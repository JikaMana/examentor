// Reads the numbers from a MySchool CBT result screenshot.
//
// 1. If ANTHROPIC_API_KEY is set, the image is read by Claude vision (most accurate).
// 2. Otherwise the built-in OCR (tesseract.js) reads the text and a parser looks for the numbers.
//
// Either way the result is validated. Anything doubtful becomes "unreadable": the student is asked
// for a clearer screenshot and the admin can open the image and type the numbers in.
import { config } from "../config.js";

const ALIASES = {
  English: ["use of english", "english language", "english"],
  Mathematics: ["mathematics", "maths", "math"],
  Physics: ["physics"],
  Chemistry: ["chemistry"],
  Biology: ["biology"],
  Economics: ["economics"],
  Government: ["government"],
  "Literature in English": ["literature in english", "literature"],
};

const int = (s) =>
  s == null ? null : parseInt(String(s).replace(/[^\d]/g, ""), 10);

export function validateWeekly(r) {
  if (!r) return null;
  const questions = int(r.questions),
    score = int(r.score);
  if (!Number.isFinite(questions) || !Number.isFinite(score)) return null;
  if (questions < 1 || questions > 400 || score < 0 || score > questions)
    return null;
  return { questions, score };
}

export function validateMock(r, subjects) {
  if (!r?.subjects) return null;
  const scores = {};
  for (const s of subjects) {
    const v = int(r.subjects[s]);
    if (!Number.isFinite(v) || v < 0 || v > 100) return null;
    scores[s] = v;
  }
  const overall = Object.values(scores).reduce((a, b) => a + b, 0);
  const read = int(r.overall);
  if (Number.isFinite(read) && read !== overall) return null;
  return {
    questions: 180,
    score: Math.round((overall / 400) * 180),
    mock: { scores, overall },
  };
}

// ---------- text parser (used after OCR) ----------

export function parseWeeklyText(text) {
  const t = text.toLowerCase().replace(/[|]/g, " ");
  let questions = null;
  let score = null;

  // 1. Get the total number of questions from its explicit label.
  const totalMatch = t.match(
    /total\s*(?:number\s*of\s*)?questions?[^\d]{0,25}(\d{1,3})/,
  );

  if (totalMatch) {
    questions = int(totalMatch[1]);
  }

  // 2. Prioritise the explicitly labelled Correct Answers field.
  // The word boundary prevents matching "correct" inside "incorrect".
  const correctMatch = t.match(
    /\bcorrect(?:\s+answers?)?\b[^\d]{0,35}(\d{1,3})(?:\s*(?:\/|out of|of)\s*(\d{1,3}))?/,
  );

  if (correctMatch) {
    score = int(correctMatch[1]);

    // Use the denominator if the correct-answer ratio contains one.
    if (correctMatch[2]) {
      questions = int(correctMatch[2]);
    }
  }

  // 3. Fallback for result screenshots without a Correct Answers label.
  // Never use a ratio from a line labelled Incorrect Answers.
  if (score === null) {
    const lines = t.split(/\r?\n/);

    for (const line of lines) {
      if (/\bincorrect\b/.test(line)) continue;

      const ratio = line.match(
        /(?:score|marks?|result)[^\d]{0,25}(\d{1,3})\s*(?:\/|out of|of)\s*(\d{1,3})/,
      );

      if (ratio) {
        score = int(ratio[1]);
        if (questions === null) {
          questions = int(ratio[2]);
        }
        break;
      }
    }
  }

  // 4. Last fallback: look for an explicitly labelled score.
  if (score === null) {
    const scoreMatch = t.match(
      /\b(?:score|marks?\s*obtained|total\s*score)\b[^\d]{0,25}(\d{1,3})(?!\s*%)/,
    );

    if (scoreMatch) {
      score = int(scoreMatch[1]);
    }
  }

  return validateWeekly({ questions, score });
}

export function parseMockText(text, subjects) {
  const lines = text.toLowerCase().split(/\r?\n/);
  const found = {};
  for (const s of subjects) {
    const aliases = ALIASES[s] || [s.toLowerCase()];
    for (const line of lines) {
      if (!aliases.some((a) => line.includes(a))) continue;
      const nums = [...line.matchAll(/(\d{1,3})(?:\s*\/\s*100)?/g)]
        .map((m) => int(m[1]))
        .filter((n) => n >= 0 && n <= 100);
      if (nums.length) {
        found[s] = nums[nums.length - 1];
        break;
      }
    }
  }
  const ov = text
    .toLowerCase()
    .match(
      /(?:aggregate|overall|total(?:\s*score)?)[^\d\n]{0,25}(\d{2,3})(?:\s*\/\s*400)?/,
    );
  return validateMock(
    { subjects: found, overall: ov ? int(ov[1]) : null },
    subjects,
  );
}

// ---------- OCR ----------
let workerPromise = null;
async function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import("tesseract.js");
      const path = await import("node:path");
      const { createRequire } = await import("node:module");
      // Language data ships with the @tesseract.js-data/eng package, so no download is needed at runtime.
      const pkg = createRequire(import.meta.url).resolve(
        "@tesseract.js-data/eng/package.json",
      );
      const langPath = path.join(path.dirname(pkg), "4.0.0_best_int");
      return createWorker("eng", 1, {
        langPath,
        errorHandler: (e) => console.warn("OCR worker error:", e?.message || e),
      });
    })().catch((e) => {
      workerPromise = null;
      throw e;
    });
  }
  return workerPromise;
}

async function prepare(buffer) {
  try {
    const sharp = (await import("sharp")).default;
    return await sharp(buffer)
      .rotate()
      .grayscale()
      .normalize()
      .resize({ width: 1800, withoutEnlargement: false })
      .png()
      .toBuffer();
  } catch {
    return buffer;
  }
}

async function ocrRead(buffer) {
  const worker = await getWorker();
  const img = await prepare(buffer);
  const timeout = new Promise((_, rej) =>
    setTimeout(() => rej(new Error("OCR timed out")), 60000),
  );
  const { data } = await Promise.race([worker.recognize(img), timeout]);
  return data.text || "";
}

// ---------- Claude vision ----------
async function aiRead(buffer, mime, { type, subjects }) {
  const prompt =
    type === "mock"
      ? `This is a screenshot of a JAMB CBT full mock result.
Subjects expected: ${subjects.join(", ")}.

Return ONLY JSON:
{"readable":true,"subjects":{"<subject>":<score out of 100>},"overall":<overall score out of 400 or null>}

For each subject, extract its actual score. If you cannot confidently identify a score, return {"readable":false}.`
      : `You are extracting a student's CBT test result from a screenshot.

Carefully distinguish between these fields:

- Total Questions: the total number of questions in the test.
- Correct Answers: the number of questions answered correctly.
- Incorrect Answers: the number of questions answered incorrectly.
- Percentage: the percentage score.

IMPORTANT RULES:
1. The "score" MUST be the number beside or under "Correct Answers".
2. NEVER use the number beside "Incorrect Answers" as the score.
3. Do not confuse the percentage with the number of correct answers.
4. If the screenshot says Correct Answers: 42 / 50 and Incorrect Answers: 8 / 50, return questions: 50 and score: 42.
5. Check the labels carefully before deciding.
6. If the labels or numbers are unclear, return {"readable":false}.

Return ONLY this JSON:
{"readable":true,"questions":50,"score":42}

No explanation or additional text.`;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": config.anthropic.key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: config.anthropic.model,
      max_tokens: 400,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mime,
                data: buffer.toString("base64"),
              },
            },
            { type: "text", text: prompt },
          ],
        },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}`);
  const data = await res.json();
  const text = (data.content || []).map((c) => c.text || "").join("");
  const json = JSON.parse(
    text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
  );
  return json.readable === false ? null : json;
}

// Returns { ok: true, questions, score, mock?, readBy } or { ok: false }
export async function readCbt(buffer, mime, { type, subjects }) {
  try {
    if (config.anthropic.key) {
      const j = await aiRead(buffer, mime, { type, subjects });
      const v = type === "mock" ? validateMock(j, subjects) : validateWeekly(j);
      if (v) return { ok: true, ...v, readBy: "ai" };
    }
  } catch (e) {
    console.warn("AI read failed, trying OCR:", e.message);
  }
  try {
    const text = await ocrRead(buffer);
    console.log("CBT OCR TEXT", text);
    const v =
      type === "mock" ? parseMockText(text, subjects) : parseWeeklyText(text);

    console.log("CBT PARSED RESULT:", v);

    if (v) return { ok: true, ...v, readBy: "ocr" };
  } catch (e) {
    console.warn("OCR failed:", e.message);
  }
  return { ok: false };
}
