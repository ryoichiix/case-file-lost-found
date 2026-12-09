# LinkedIn post (ready to paste)

Every lost item is a case. So I built a detective to work it. 🕵️

For PromptWars x NIAT Aurora by Google for Developers and Hack2Skill, the challenge was **The Lost & Found Detective**: an AI-powered Lost & Found platform that matches lost and found items using images, descriptions, timestamps and locations, verifies ownership through relevant questions, notifies users and facilitates recovery through an agentic workflow.

Meet **Case File**. Here's how it solves the problem:

🔎 **Intake Agent.** Gemini vision turns a photo and a description into structured attributes and writes accessible alt text. The finder also records one private detail that only the true owner would know, and it never leaves the server.

🧠 **Detective Agent.** A bounded Gemini function-calling loop searches open cases and scores every candidate on four explainable signals: semantic similarity (Gemini embeddings), attribute overlap, timestamp plausibility and location distance. It opens ownership verification on strong matches by itself, and you watch its trace stream live.

❓ **Interrogator Agent.** It writes ownership questions from the finder's private details without giving them away, then grades the answers with schema-validated Gemini plus deterministic rules that catch prompt injection and guess-spraying.

🤝 **Recovery.** Both sides get notified. Contact details unlock only after verification, and the app suggests a safe, staffed public handover point and a daylight time window.

**Built with:** Gemini via the official @google/genai SDK (vision, structured JSON output, embeddings, function calling), Google Cloud Firestore reached keylessly through Workload Identity Federation, Next.js 16 + TypeScript, deployed on Vercel. It ships with zod validation everywhere, EXIF/GPS stripping, a nonce-based CSP, rate limits, a model spend cap, Vitest + axe accessibility tests and GitHub Actions CI.

Try it, no login needed: https://promptwars-lost-found-two.vercel.app
Code: https://github.com/ryoichiix/case-file-lost-found

#PromptWars #GoogleForDevelopers #Hack2Skill #Gemini #GoogleCloud #AI #AgenticAI

Tag: Google for Developers, Hack2Skill
