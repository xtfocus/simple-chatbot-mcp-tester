# Simple Chatbot Development Journey

## Overview

This document chronicles the development journey of the `simple-chatbot` - a test interface for MCP (Model Context Protocol) integration with functional chat and tool calling capabilities. The chatbot serves as a simplified alternative to the MCP Inspector, focusing on practical tool execution and real-time notifications.

## Project Goals

- **Primary**: Create a test interface for chat + tools integration
- **Secondary**: Demonstrate MCP server-client communication
- **Tertiary**: Provide a foundation for advanced chatbot features

## Development Journey

### Phase 1: Initial Setup and Architecture

**Challenge**: Understanding the existing MCP ecosystem
- Analyzed `mcp-server` (backend with OAuth and tool registry)
- Studied `inspector` (existing test client) for reference
- Examined `better-chatbot` for UI inspiration (but avoided over-engineering)

**Decision**: Use Next.js for simplicity and React ecosystem compatibility
- Port: 3002 (to avoid conflicts with mcp-server on 3000)
- Framework: Next.js 15.5.2 with TypeScript
- Styling: Tailwind CSS with dark theme

### Phase 2: Connection and Authentication

**Challenge**: Establishing secure connection to MCP server
- **Issue**: 401 Unauthorized errors due to missing OAuth token
- **Solution**: Implemented manual OAuth token input field
- **Learning**: MCP server uses OAuth Proxy Pattern for GitHub authentication

**Key Implementation**:
```typescript
// OAuth token input in UI
const [oauthToken, setOauthToken] = useState<string>('');

// Token passed to MCP client
await client.connect(serverUrl, oauthToken);
```

### Phase 3: Transport Protocol Issues

**Challenge**: Choosing correct transport mechanism
- **Initial**: Attempted SSE (Server-Sent Events) transport
- **Problem**: Method Not Allowed (405) errors
- **Solution**: Switched to StreamableHTTPClientTransport
- **Learning**: MCP supports multiple transports, HTTP is more reliable for web clients

**Key Implementation**:
```typescript
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

this.transport = new StreamableHTTPClientTransport(new URL(serverUrl), {
  fetch: (url, init) => fetch(url, { ...init, headers: { ...init?.headers, ...headers } }),
});
```

### Phase 4: CORS Configuration

**Challenge**: Cross-origin requests blocked
- **Problem**: Browser CORS errors preventing MCP server communication
- **Solution**: Added comprehensive CORS headers to MCP server
- **Implementation**: Modified `mcp-server/app/[transport]/route.ts`

```typescript
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, mcp-protocol-version, Cache-Control',
};
```

### Phase 5: Token Authentication Refinement

**Challenge**: Wrong token type being used
- **Problem**: GitHub token vs MCP access token confusion
- **Solution**: Modified OAuth callback to generate MCP access tokens
- **Implementation**: Updated token exchange flow in `mcp-server/app/api/auth/callback/github/route.ts`

### Phase 6: HTTP Header Requirements

**Challenge**: MCP server rejecting requests due to missing headers
- **Problem**: 406 Not Acceptable and 415 Unsupported Media Type errors
- **Solution**: Added required Accept and Content-Type headers

```typescript
const headers: HeadersInit = {
  'Accept': 'text/event-stream, application/json',
  'Content-Type': 'application/json',
};
```

### Phase 7: Tool Argument Parsing

**Challenge**: Tools failing due to incorrect argument parsing
- **Problem**: MCP error -32602: Invalid arguments
- **Solution**: Implemented robust argument parsing for each tool type
- **Implementation**: Added type conversion and validation in `handleToolCommand`

```typescript
// Example for roll_dice tool
if (toolName === 'roll_dice') {
  toolArgs.sides = parseInt(args[0]);
  if (isNaN(toolArgs.sides)) { /* error handling */ }
  if (args.length > 1) {
    toolArgs.count = parseInt(args[1]);
  }
}
```

### Phase 8: Notification System (The Big Challenge)

**Challenge**: Progress notifications not appearing in chat interface
- **Initial Approach**: Tried using notification handlers (`setNotificationHandler`)
- **Problem**: Notifications were being sent but not received
- **Breakthrough**: Discovered MCP Inspector uses `onprogress` callback in request options
- **Solution**: Implemented progress notifications through request options

**Key Discovery**:
```typescript
// WRONG approach (what we tried first)
this.client.setNotificationHandler(ProgressNotificationSchema, (notification) => {
  // This doesn't work for progress notifications
});

// CORRECT approach (how MCP Inspector does it)
const response = await this.client.request({
  method: 'tools/call',
  params: { name, arguments: arguments_ },
}, CallToolResultSchema, {
  onprogress: (params: any) => {
    // Progress notifications come through here
    this.onNotification?.({
      type: 'progress',
      message: params.message || 'Progress update',
      data: params,
      timestamp: new Date(),
    });
  },
  resetTimeoutOnProgress: true,
});
```

### Phase 9: UI/UX Improvements

**Challenge**: Creating intuitive user experience
- **Solution**: Implemented dark theme, tool argument tooltips, and expandable details
- **Features**: 
  - Native browser tooltips on hover
  - Expandable tool argument details
  - Real-time notification display in chat
  - Command syntax support (`/tool-name` and `\tool-name`)

### Phase 10: Bug Fixes and Polish

**Challenge**: Wait tool showing incorrect progress (6/5s)
- **Problem**: Progress calculation exceeding total duration
- **Solution**: Added `Math.min()` to cap progress at total

```typescript
// Before: currentTime = (i + 1) * interval; // Could exceed total
// After: currentTime = Math.min((i + 1) * interval, total); // Capped at total
```

## Current Implementation

### Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Simple        │    │   MCP           │    │   MCP           │
│   Chatbot       │◄──►│   Client        │◄──►│   Server        │
│   (Next.js)     │    │   (SDK)         │    │   (Tools)       │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### Key Components

1. **MCPClient** (`src/lib/mcp-client.ts`)
   - Handles connection, authentication, and tool execution
   - Manages progress notifications via `onprogress` callback
   - Provides tool discovery and execution capabilities

2. **ChatInterface** (`src/components/chat-interface.tsx`)
   - Main UI component with dark theme
   - Tool argument parsing and validation
   - Real-time notification display
   - Command syntax support

3. **Type Definitions** (`src/types/mcp.ts`)
   - TypeScript interfaces for type safety
   - ChatMessage, MCPTool, ConnectionStatus, Notification types

### Supported Tools

- `roll_dice` - Dice rolling with configurable sides and count
- `echo` - Simple message echoing
- `wait` - Progress tracking with custom intervals
- `generic_notifier_demo` - Demonstration of notification system

### Command Syntax

- `/tool-name args` - Execute tool with arguments
- `\tool-name args` - Alternative syntax (normalized to forward slash)
- `/help` - Show available tools
- `/list` - List all available tools

## Future Plans: Advanced Chatbot Interface

### Phase 1: Enhanced Tool Integration

**Goal**: Implement `@mcp-server/tool-name` syntax for tool mentions

**Implementation Plan**:
```typescript
// Parse messages for tool mentions
const toolMentionRegex = /@mcp-server\/([a-zA-Z0-9_-]+)/g;
const mentions = message.match(toolMentionRegex);

// Auto-suggest tools based on context
const suggestTools = (context: string) => {
  // AI-powered tool suggestion based on user intent
};
```

**Features**:
- Natural language tool invocation
- Context-aware tool suggestions
- Tool result integration in conversation flow
- Multi-tool execution chains

### Phase 2: Advanced Chat Features

**Goal**: Transform into a functional chatbot with MCP integration

**Features**:
- **Conversation Memory**: Maintain context across tool executions
- **Tool Chaining**: Execute multiple tools in sequence
- **Conditional Logic**: Tool execution based on previous results
- **Streaming Responses**: Real-time response generation
- **Error Recovery**: Graceful handling of tool failures

**Implementation**:
```typescript
interface ChatSession {
  id: string;
  messages: ChatMessage[];
  toolContext: Map<string, any>;
  executionHistory: ToolExecution[];
}

class AdvancedChatbot {
  async processMessage(message: string, session: ChatSession) {
    // 1. Parse for tool mentions
    const toolMentions = this.extractToolMentions(message);
    
    // 2. Generate response with tool integration
    const response = await this.generateResponse(message, toolMentions, session);
    
    // 3. Execute tools if needed
    const toolResults = await this.executeTools(toolMentions, session);
    
    // 4. Update conversation context
    this.updateContext(session, response, toolResults);
    
    return { response, toolResults };
  }
}
```

### Phase 3: AI Integration

**Goal**: Add AI-powered conversation capabilities

**Features**:
- **Intent Recognition**: Understand user requests and suggest appropriate tools
- **Natural Language Processing**: Convert natural language to tool calls
- **Response Generation**: Generate human-like responses incorporating tool results
- **Learning**: Improve suggestions based on usage patterns

**Implementation**:
```typescript
interface AIProvider {
  generateResponse(context: ChatContext): Promise<string>;
  suggestTools(intent: string): Promise<MCPTool[]>;
  parseToolIntent(message: string): Promise<ToolIntent>;
}

class AIChatbot extends AdvancedChatbot {
  constructor(private aiProvider: AIProvider) {
    super();
  }
  
  async processMessage(message: string, session: ChatSession) {
    // 1. AI intent analysis
    const intent = await this.aiProvider.parseToolIntent(message);
    
    // 2. Tool suggestion
    const suggestedTools = await this.aiProvider.suggestTools(intent.type);
    
    // 3. Response generation
    const response = await this.aiProvider.generateResponse({
      message,
      intent,
      availableTools: suggestedTools,
      session
    });
    
    return super.processMessage(response, session);
  }
}
```

### Phase 4: Advanced UI Features

**Goal**: Create a comprehensive testing and development interface

**Features**:
- **Tool Builder**: Visual tool creation and testing
- **Session Management**: Save and restore chat sessions
- **Performance Monitoring**: Track tool execution times and success rates
- **Debugging Tools**: Inspect MCP protocol messages
- **Plugin System**: Extend functionality with custom plugins

**Implementation**:
```typescript
interface Plugin {
  name: string;
  version: string;
  install(chatbot: AdvancedChatbot): void;
  uninstall(): void;
}

class PluginManager {
  private plugins: Map<string, Plugin> = new Map();
  
  install(plugin: Plugin) {
    plugin.install(this.chatbot);
    this.plugins.set(plugin.name, plugin);
  }
}
```

### Phase 5: Production Features

**Goal**: Make it production-ready for real-world usage

**Features**:
- **Multi-User Support**: Handle multiple concurrent users
- **Authentication**: User management and permissions
- **Rate Limiting**: Prevent abuse of tool execution
- **Monitoring**: Comprehensive logging and analytics
- **Deployment**: Docker containers and cloud deployment

## Technical Lessons Learned

### 1. MCP Protocol Understanding
- Progress notifications use `onprogress` callback, not notification handlers
- HTTP transport is more reliable than SSE for web clients
- Proper headers are crucial for MCP communication

### 2. OAuth Integration
- MCP servers can use OAuth Proxy Pattern for authentication
- Token exchange flow needs to be carefully implemented
- Client secret management is critical

### 3. Error Handling
- Comprehensive error handling at multiple levels
- User-friendly error messages
- Graceful degradation when tools fail

### 4. Real-time Communication
- Progress notifications require special handling
- Timeout management is important for long-running operations
- Debugging real-time features requires extensive logging

## Conclusion

The simple-chatbot successfully demonstrates MCP integration with functional tool execution and real-time notifications. The development journey involved solving multiple technical challenges, from authentication to notification handling. The current implementation provides a solid foundation for building advanced chatbot features with natural language tool integration.

The future roadmap focuses on transforming this into a comprehensive testing interface that combines the best of MCP Inspector's debugging capabilities with advanced chatbot functionality, ultimately creating a powerful platform for MCP tool development and testing.

## Getting Started

1. **Setup MCP Server**: Follow instructions in `mcp-server/README.md`
2. **Start Simple Chatbot**: `cd simple-chatbot && npm run dev`
3. **Get OAuth Token**: Visit `http://localhost:3000` and complete GitHub OAuth
4. **Connect**: Enter token in chatbot and start testing tools

## Commands

- `/help` - Show available commands
- `/list` - List all tools
- `/roll_dice 6 2` - Roll 2 six-sided dice
- `/echo "Hello World"` - Echo a message
- `/wait 10 2 "Processing..."` - Wait with progress updates
- `/generic_notifier_demo "Test" 1 3` - Demo notifications

Happy testing! 🚀
