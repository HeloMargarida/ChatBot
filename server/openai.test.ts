import { describe, expect, it } from "vitest";
import { invokeLLM } from "./_core/llm";

describe("OpenAI API Integration", () => {
  it("should successfully call OpenAI API with valid credentials", async () => {
    const response = await invokeLLM({
      messages: [
        {
          role: "user",
          content: "Say 'OpenAI API is working' in exactly those words.",
        },
      ],
    });

    expect(response).toBeDefined();
    expect(response.choices).toBeDefined();
    expect(response.choices.length).toBeGreaterThan(0);
    expect(response.choices[0].message.content).toBeDefined();
    expect(response.choices[0].message.content).toContain("OpenAI API is working");
  });
});
