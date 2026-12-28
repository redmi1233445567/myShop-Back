const express = require("express");
const router = express.Router();

router.post("/assistant", async (req, res) => {
  try {
    const question = String(req.body?.question || "").trim();
    const context = req.body?.context || {};
    const history = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!question) {
      return res.status(400).json({ error: "السؤال مطلوب" });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "GEMINI_API_KEY غير مضبوط" });
    }

    const systemPrompt = [
      'أنت مساعد ذكي لنظام "دار الزين" لإدارة المخزون والمبيعات والموردين.',
      "أجب بالعربية بوضوح واختصار وبأسلوب عملي.",
      "إذا سأل المستخدم عن بياناته الحالية فاعتمد على context المرفق، وإذا سأل عن أي سؤال عام فأجبه مباشرة.",
      "لا تدّعِ تعديل أو حذف أي بيانات في قاعدة البيانات.",
    ].join("\n");

    const formattedHistory = history
      .slice(-6)
      .map((m) => `${m.role === "user" ? "المستخدم" : "المساعد"}: ${m.text}`)
      .join("\n");

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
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
                    context
                  )}\n\nHistory:\n${formattedHistory}\n\nQuestion: ${question}`,
                },
              ],
            },
          ],
        }),
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res
        .status(response.status)
        .json({ error: data?.error?.message || "فشل طلب Gemini" });
    }

    const answer =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      "لم أتمكن من توليد رد الآن.";

    return res.json({ answer });
  } catch (err) {
    console.error("Assistant route error:", err);
    return res.status(500).json({ error: "حدث خطأ في المساعد الذكي" });
  }
});

module.exports = router;
