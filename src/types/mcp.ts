export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  toolCalls?: ToolCall[];
  toolResults?: ToolResult[];
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, any>;
}

export interface ToolResult {
  id: string;
  name: string;
  result: any;
  error?: string;
}

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: any;
}

export interface ConnectionStatus {
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  error?: string;
}

export interface Notification {
  id: string;
  type: 'progress' | 'info' | 'error' | 'success';
  message: string;
  data?: any;
  timestamp: Date;
}
