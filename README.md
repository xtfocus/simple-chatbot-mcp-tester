# Simple MCP Chatbot

A minimal test interface for interacting with MCP (Model Context Protocol) servers. This is designed as a simple testing tool, not a full-featured chatbot application.

## Features

- **MCP Server Connection**: Connect to MCP servers via SSE transport
- **Tool Discovery**: Automatically discover and list available tools
- **Tool Execution**: Execute MCP tools with simple command syntax
- **Real-time Notifications**: Receive progress updates and notifications from the server
- **Simple Chat Interface**: Basic chat UI for testing interactions

## Getting Started

### Prerequisites

- Node.js 18+ 
- An MCP server running (like the one in `../mcp-server/`)

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3002](http://localhost:3002) in your browser.

### Usage

1. **Start your MCP server** (from the `../mcp-server/` directory):
   ```bash
   npm run dev
   ```

2. **Connect to the server**:
   - Enter the server URL (default: `http://localhost:3000/mcp`)
   - Click "Connect"

3. **Use available tools**:
   - Type `/help` to see available commands
   - Type `/list` to see available tools
   - Type `/<tool_name>` to execute a tool

### Example Commands

```
/help          - Show available commands
/list          - List available MCP tools
/echo          - Execute the echo tool
/roll_dice     - Execute the dice rolling tool
/wait          - Execute the wait tool
```

## Architecture

This is a simple Next.js application with:

- **Frontend**: React components for chat interface
- **MCP Client**: Connection to MCP servers using the official SDK
- **Real-time Updates**: SSE for notifications and progress updates
- **Tool Management**: Discovery and execution of MCP tools

## Project Structure

```
src/
├── app/                 # Next.js app directory
├── components/          # React components
│   └── chat-interface.tsx
├── lib/                 # Utilities and services
│   └── mcp-client.ts
└── types/               # TypeScript type definitions
    └── mcp.ts
```

## Limitations

This is a **test interface**, not a production chatbot. It lacks:

- User authentication
- Chat history persistence
- Advanced UI features
- Error recovery
- Production-ready error handling

## Development Notes

- Uses Next.js 15 with App Router
- MCP SDK for server communication
- Tailwind CSS for styling
- TypeScript for type safety
- Simple command-based tool execution

## Testing with Your MCP Server

1. Make sure your MCP server is running on `http://localhost:3000`
2. The server should expose the `/mcp` endpoint for SSE connections
3. Connect using the default URL in the interface
4. Try executing tools like `echo`, `roll_dice`, or `wait`