# chat-front

Next.js 16 frontend for a simple AI chat.

## Setup

1. Start [chat-backend](../chat-backend) first.
2. `npm install`
3. Copy `.env.example` to `.env.local` if you don't already have one.
4. `npm run dev` and open http://localhost:3000

## AI chat

No sign-in. Replies stream in and can be stopped midway. Chat history is saved in your
browser's local storage, so it stays on this device and is lost if you clear site data.
The AI provider and its API key are configured on the backend only.

## UI flow

The app is a single page with two areas:

- **Sidebar:** the "New chat" button and the list of saved chats.
- **Chat area:** the messages, with the message box and Send button below them.

```mermaid
flowchart TD
    A[Open app] --> B[Empty new chat]
    B --> C[Type a message and send]
    H[Select a saved chat] --> C
    C --> D[Streaming: Thinking…, then the reply appears]
    D -->|Reply completes| E[Exchange saved]
    D -->|Stop| F[Question and any partial reply saved]
    D -->|Error after some text| G[Partial reply saved, error shown]
    D -->|Error before any text| I[Message returns to the box, error shown]
    E --> C
    F --> C
    G --> C
    I --> C
```

### Start a chat

1. The app opens on an empty chat that says "Ask anything to start a new chat."
2. Type a message (up to 4000 characters). Press **Enter** or click **Send**. **Shift+Enter** adds a new line.
3. Send is disabled while the box is blank.

### Receive a reply

1. Your message appears on the right, and "Thinking…" appears on the left.
2. The reply streams in as formatted Markdown, and the view scrolls to follow it. Links open in a new
   tab. Images are not loaded; only their alt text is shown.
3. **Send** changes to **Stop** until the reply ends.
4. While a reply is streaming, you can't start, open or delete chats.

Only the last 30 messages of a chat are sent to the backend.

### Save and manage chats

- A chat is added to the sidebar after its first exchange ends. Its title is the first 60 characters
  of the first message.
- The chat you last sent a message in moves to the top of the list.
- Click a title to open that chat.
- Click **×** and confirm to delete a chat. Deleting the open chat returns you to an empty one.
- Click **New chat** to start another.
- Changes to saved chats also show up in other open tabs.

### Errors

Errors appear in red above the message box. They clear when you send again, open another chat or
start a new one.

### Small screens

The sidebar and chat area are shown one at a time. Tap **Chats** to open the sidebar. Tap a chat or
**New chat** to go back.
