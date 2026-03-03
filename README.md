# AZ-900 Azure Fundamentals Flashcards

A spaced-repetition flashcard app for studying the Microsoft AZ-900 Azure Fundamentals certification exam.

## Features

- **300 verified flashcards** across all 6 AZ-900 exam domains
- **Spaced repetition** algorithm that adapts to your performance (Wrong / Hard / Good / Easy grading)
- **Active collection system** that maintains a working set of ~15 cards, automatically replacing mastered cards with new ones
- **Progress tracking** with per-domain mastery percentages, weak area identification, and session history
- **Study streaks** and session summaries with accuracy stats

## Exam Domains

| # | Domain | Cards |
|---|--------|-------|
| 1 | Cloud Concepts | 50 |
| 2 | Azure Architecture & Core Services | 60 |
| 3 | Compute, Storage & Networking | 80 |
| 4 | Security & Identity | 55 |
| 5 | Governance & Monitoring | 30 |
| 6 | Cost Management | 25 |

## Quick Start

```bash
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
cert-flashcards/
├── server.js              # Express API server
├── data/
│   ├── cards.json         # All 300 flashcards
│   └── progress.json      # Your study progress (auto-generated)
├── public/
│   ├── index.html
│   ├── css/
│   └── js/
│       ├── app.js         # SPA router
│       ├── api.js          # API client
│       ├── views/          # Landing, study, summary, dashboard
│       └── components/     # Card, progress ring, toast
└── study-materials/        # Source markdown notes used to create the cards
```

## API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/domains` | Domain list with mastery stats |
| POST | `/api/session/start` | Start a study session (body: `{domainIds: [1,2,...]}`) |
| POST | `/api/session/grade` | Grade a card (body: `{cardId, grade, domainIds}`) |
| POST | `/api/session/end` | End session and get summary |
| GET | `/api/dashboard` | Full progress stats, weak areas, streaks |
| POST | `/api/progress/reset` | Reset all progress |
