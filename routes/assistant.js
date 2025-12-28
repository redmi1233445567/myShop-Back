const express = require("express");
const router = express.Router();

router.post("/assistant", async (req, res) => {
  try {
    const { question, context } = req.body || {};
    if (!question || !String(question).trim()) {
      return res.status(400).json({ error: "السؤال مطلوب" });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "GEMINI_API_KEY غير مضبوط" });
    }

    const systemPrompt = `
أنت مساعد ذكي لنظام "دار الزين" (Dar Al-Zain Inventory) لإدارة المخزون والمبيعات والموردين.
أجب بالعربية بوضوح واختصار.
- إذا سأل المستخدم عن بياناته الحالية (الأقسام، المنتجات، النواقص، المبيعات، المديونية)، اعتمد على JSON المرفق في context.
- إذا سأل عن أي سؤال عام أو تقني أو إداري خارج النظام، جاوب عليه طبيعي ومفيد.
- لا تدّعِ تنفيذ تعديلات أو حذف في قاعدة البيانات.
`.trim();

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Context:\n${JSON.stringify(
                    context || {}
                  )}\n\nQuestion: ${question}`,
                },
              ],
            },
          ],
        }),
      }
    );

    const data = await response.json();
    const answer =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      "لم أتمكن من توليد رد الآن.";

    return res.json({ answer });
  } catch (err) {
    console.error("Assistant error:", err);
    return res.status(500).json({ error: "حدث خطأ في المساعد الذكي" });
  }
});

module.exports = router;
