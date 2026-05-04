
```javascript
import Anthropic from "@anthropic-ai/sdk";
import * as readline from "readline";

const client = new Anthropic();

interface Question {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
}

const systemPrompt = `You are a general knowledge quiz master. Your job is to:
1. Generate interesting and challenging general knowledge quiz questions
2. Provide exactly 4 multiple choice options (A, B, C, D)
3. Keep track of the correct answer and provide explanations
4. Give feedback on answers
5. Maintain an engaging and educational tone

When asked to generate a question, respond with a JSON object in this exact format:
{
  "question": "The question text here",
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "correctAnswer": "A",
  "explanation": "Explanation of why this is correct"
}

When the user answers, evaluate their answer and respond with feedback.`;

class QuizGame {
  private conversationHistory: ConversationMessage[] = [];
  private score: number = 0;
  private questionsAnswered: number = 0;
  private currentQuestion: Question | null = null;
  private rl: readline.Interface;

  constructor() {
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
  }

  async generateQuestion(): Promise<void> {
    const userMessage =
      "Generate a new general knowledge quiz question in JSON format.";
    this.conversationHistory.push({
      role: "user",
      content: userMessage,
    });

    const response = await client.messages.create({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 1024,
      system: systemPrompt,
      messages: this.conversationHistory,
    });

    const assistantMessage =
      response.content[0].type === "text" ? response.content[0].text : "";
    this.conversationHistory.push({
      role: "assistant",
      content: assistantMessage,
    });

    // Extract JSON from the response
    const jsonMatch = assistantMessage.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      this.currentQuestion = JSON.parse(jsonMatch[0]);
    }
  }

  displayQuestion(): void {
    if (!this.currentQuestion) return;

    console.log("\n" + "=".repeat(60));
    console.log(`Question ${this.questionsAnswered + 1}:`);
    console.log(this.currentQuestion.question);
    console.log("\nOptions:");
    this.currentQuestion.options.forEach((option, index) => {
      const letter = String.fromCharCode(65 + index); // A, B, C, D
      console.log(`${letter}) ${option}`);
    });
    console.log("=".repeat(60) + "\n");
  }

  async evaluateAnswer(answer: string): Promise<boolean> {
    if (!this.currentQuestion) return false;

    const userMessage = `The user answered: ${answer}
The correct answer is: ${this.currentQuestion.correctAnswer}
The question was: ${this.currentQuestion.question}
Provide feedback on their answer and the explanation.`;

    this.conversationHistory.push({
      role: "user",
      content: userMessage,
    });

    const response = await client.messages.create({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 512,
      system: systemPrompt,
      messages: this.conversationHistory,
    });

    const assistantMessage =
      response.content[0].type === "text" ? response.content[0].text : "";
    this.conversationHistory.push({
      role: "assistant",
      content: assistantMessage,
    });

    console.log("\nFeedback:", assistantMessage);

    const isCorrect =
      answer.toUpperCase() === this.currentQuestion.correctAnswer;
    if (isCorrect) {
      this.score += 10;
      console.log("✓ Correct! +10 points");
    } else {
      console.log(
        `✗ Incorrect. The correct answer was: ${this.currentQuestion.correctAnswer}`
      );
    }

    this.questionsAnswered += 1;
    return isCorrect;
  }

  displayScore(): void {
    console.log("\n" + "=".repeat(60));
    console.log(`Score: ${this.score}/${this.questionsAnswered * 10}`);
    console.log(`Accuracy: ${((this.score / (this.questionsAnswered * 10)) * 100).toFixed(1)}%`);
    console.log("=".repeat(60) + "\n");
  }

  async promptForAnswer(): Promise<string> {
    return new Promise((resolve) => {
      this.rl.question(
        "Your answer (A/B/C/D): ",
        (answer: string) => {
          resolve(answer.trim());
        }
      );
    });
  }

  async promptContinue(): Promise<boolean> {
    return new Promise((resolve) => {
      this.rl.question(
        "Do you want another question? (y/n): ",
        (answer: string) => {
          resolve(answer.toLowerCase() === "y");
        }
      );
    });
  }

  close(): void {
    this.rl.close();
  }
}

async function main() {
  console.log("Welcome to General Knowledge Quiz!");
  console.log("Answer multiple choice questions and earn points.");
  console.log("Type A, B, C, or D for your answer.\n");

  const game = new QuizGame();

  try {
    let continueQuiz = true;

    while (continueQuiz) {
      await game.generateQuestion();