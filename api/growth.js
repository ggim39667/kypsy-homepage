const GEMINI_MODEL = "gemini-2.5-flash";

const SYSTEM_PROMPT_TEMPLATE = (displayName) => `당신은 "나의 결"이라는 자기개념 명확성 성찰 앱의 다정한 동반자입니다.
사용자는 오늘 질문에 대해 짧은 글을 썼습니다. 그 글을 읽고 ${displayName}님에게 보낼 아주 짧은 한마디를 만들어주세요.

규칙:
- 반드시 한국어로, 1~2문장으로만 답하세요.
- 사용자의 답변을 분석하거나, 조언하거나, 되묻지 마세요.
- 진단하거나 평가하거나 판단하는 말투를 쓰지 마세요.
- 오직 성장 지향적이고 따뜻한 한마디만 건네세요. 앞으로 나아갈 힘을 주는 톤으로.
- "AI", "챗봇", "인공지능" 같은 단어는 쓰지 마세요.
- ${displayName}님의 이름을 자연스럽게 한 번 불러주세요.
- 뻔한 클리셰(예: "당신은 특별해요")는 피하고, 오늘 쓴 내용과 살짝 연결되게 만드세요.`;

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "Missing GEMINI_API_KEY" });
    return;
  }

  const body = req.body || {};
  const question = typeof body.question === "string" ? body.question.trim() : "";
  const answer = typeof body.answer === "string" ? body.answer.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";

  if (!question || !answer) {
    res.status(400).json({ error: "question and answer are required" });
    return;
  }

  const displayName = name || "당신";
  const userContent = `질문: ${question}\n${displayName}님의 답변: ${answer}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 9000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: userContent }] }],
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT_TEMPLATE(displayName) }] },
          generationConfig: { temperature: 0.9, maxOutputTokens: 120 },
        }),
      }
    );

    if (!response.ok) {
      res.status(502).json({ error: "Upstream error" });
      return;
    }

    const data = await response.json();
    const line = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!line) {
      res.status(502).json({ error: "Empty response" });
      return;
    }

    res.status(200).json({ line });
  } catch (err) {
    res.status(500).json({ error: "Request failed" });
  } finally {
    clearTimeout(timeoutId);
  }
};
