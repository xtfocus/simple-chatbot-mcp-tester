'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Wrench, AlertCircle, CheckCircle } from 'lucide-react';
import type { ChatMessage, MCPTool, ConnectionStatus, Notification } from '@/types/mcp';
import { MCPClient } from '@/lib/mcp-client';

export default function ChatInterface() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [tools, setTools] = useState<MCPTool[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({ status: 'disconnected' });
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [serverUrl, setServerUrl] = useState('http://localhost:3000/mcp');
  const [oauthToken, setOauthToken] = useState('');
  const [mcpClient, setMcpClient] = useState<MCPClient | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleConnect = async () => {
    if (isConnecting) return;
    
    setIsConnecting(true);
    try {
      const client = new MCPClient(
        setConnectionStatus,
        (notification) => {
          console.log('[ChatInterface] Notification callback triggered with:', notification);
          console.log('[ChatInterface] Notification type:', notification.type);
          console.log('[ChatInterface] Notification message:', notification.message);
          
          setNotifications(prev => [notification, ...prev.slice(0, 9)]); // Keep last 10
          
          // Also add notification as a chat message
          const getNotificationIcon = (type: string) => {
            switch (type) {
              case 'progress': return '⏳';
              case 'info': return 'ℹ️';
              case 'error': return '❌';
              case 'success': return '✅';
              default: return '📢';
            }
          };
          
          const notificationMessage: ChatMessage = {
            id: `notification-${notification.id}`,
            role: 'assistant',
            content: `${getNotificationIcon(notification.type)} **${notification.type.toUpperCase()}**: ${notification.message}`,
            timestamp: notification.timestamp,
          };
          
          console.log('[ChatInterface] Adding notification message to chat:', notificationMessage);
          setMessages(prev => {
            console.log('[ChatInterface] Current messages before adding notification:', prev.length);
            const newMessages = [...prev, notificationMessage];
            console.log('[ChatInterface] New messages after adding notification:', newMessages.length);
            return newMessages;
          });
        },
        setTools
      );
      
      await client.connect(serverUrl, oauthToken);
      setMcpClient(client);
      
      // Add welcome message
      setMessages([{
        id: Date.now().toString(),
        role: 'assistant',
        content: `Connected to MCP server at ${serverUrl}. Use /list to see available tools.`,
        timestamp: new Date(),
      }]);
    } catch (error) {
      console.error('Connection failed:', error);
      const errorMessage: ChatMessage = {
        id: Date.now().toString(),
        role: 'assistant',
        content: `Failed to connect to MCP server: ${error instanceof Error ? error.message : 'Unknown error'}. 

This is likely due to OAuth authentication. Please:
1. Make sure your MCP server is running on port 3000
2. Click "Open OAuth Login" to complete GitHub OAuth
3. Copy the OAuth token from the success page
4. Paste the token in the "OAuth Token" field above
5. Click "Connect" again

The token should be displayed on the OAuth success page after GitHub authentication.`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (mcpClient) {
      await mcpClient.disconnect();
      setMcpClient(null);
      setTools([]);
      setMessages([]);
    }
  };

  const handleSendMessage = async () => {
    if (!input.trim() || !mcpClient) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');

    // Simple command parsing for tool execution
    if (input.startsWith('/') || input.startsWith('\\')) {
      // Normalize command to use forward slash
      const normalizedCommand = input.startsWith('\\') ? '/' + input.slice(1) : input;
      await handleToolCommand(normalizedCommand, userMessage.id);
    } else {
      // Regular chat response
      const assistantMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `I received your message: "${input}". Use /help to see available tools.`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, assistantMessage]);
    }
  };

  const handleToolCommand = async (command: string, messageId: string) => {
    const parts = command.slice(1).split(' ');
    const toolName = parts[0];
    const args = parts.slice(1);

    if (toolName === 'help') {
      const helpMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Available tools:\n${tools.map(t => `- ${t.name}: ${t.description}`).join('\n')}\n\nUsage: /<tool_name> <args>`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, helpMessage]);
      return;
    }

    if (toolName === 'list') {
      const listMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Available tools: ${tools.map(t => t.name).join(', ')}`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, listMessage]);
      return;
    }

    // Find the tool
    const tool = tools.find(t => t.name === toolName);
    if (!tool) {
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Tool "${toolName}" not found. Use /list to see available tools.`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
      return;
    }

    // Parse arguments based on tool name
    let toolArgs: any = {};
    
    if (toolName === 'roll_dice') {
      // roll_dice expects: sides (required), count (optional), showProgress (optional)
      if (args.length === 0) {
        const errorMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `Usage: /roll_dice <sides> [count] [showProgress]\nExample: /roll_dice 6 2 true`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, errorMessage]);
        return;
      }
      
      toolArgs.sides = parseInt(args[0]);
      if (isNaN(toolArgs.sides)) {
        const errorMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `Invalid sides value: "${args[0]}". Must be a number.`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, errorMessage]);
        return;
      }
      
      if (args.length > 1) {
        toolArgs.count = parseInt(args[1]);
        if (isNaN(toolArgs.count)) {
          const errorMessage: ChatMessage = {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            content: `Invalid count value: "${args[1]}". Must be a number.`,
            timestamp: new Date(),
          };
          setMessages(prev => [...prev, errorMessage]);
          return;
        }
      }
      
      if (args.length > 2) {
        toolArgs.showProgress = args[2].toLowerCase() === 'true';
      }
    } else if (toolName === 'echo') {
      // echo expects: message (required)
      if (args.length === 0) {
        const errorMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `Usage: /echo <message>`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, errorMessage]);
        return;
      }
      toolArgs.message = args.join(' ');
    } else if (toolName === 'wait') {
      // wait expects: total (required), interval (required), message (optional)
      if (args.length < 2) {
        const errorMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `Usage: /wait <total_seconds> <interval_seconds> [message]\nExample: /wait 10 2 "Please wait..."`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, errorMessage]);
        return;
      }
      
      toolArgs.total = parseInt(args[0]);
      if (isNaN(toolArgs.total)) {
        const errorMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `Invalid total value: "${args[0]}". Must be a number.`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, errorMessage]);
        return;
      }
      
      toolArgs.interval = parseInt(args[1]);
      if (isNaN(toolArgs.interval)) {
        const errorMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `Invalid interval value: "${args[1]}". Must be a number.`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, errorMessage]);
        return;
      }
      
      if (args.length > 2) {
        toolArgs.message = args.slice(2).join(' ').replace(/^["']|["']$/g, ''); // Remove quotes if present
      }
    } else if (toolName === 'generic_notifier_demo') {
      // generic_notifier_demo expects: message (required), delay (required), count (required)
      if (args.length < 3) {
        const errorMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `Usage: /generic_notifier_demo <message> <delay_seconds> <count>\nExample: /generic_notifier_demo "Processing" 2 3`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, errorMessage]);
        return;
      }
      
      toolArgs.message = args[0].replace(/^["']|["']$/g, ''); // Remove quotes if present
      
      toolArgs.delay = parseInt(args[1]);
      if (isNaN(toolArgs.delay)) {
        const errorMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `Invalid delay value: "${args[1]}". Must be a number.`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, errorMessage]);
        return;
      }
      
      toolArgs.count = parseInt(args[2]);
      if (isNaN(toolArgs.count)) {
        const errorMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `Invalid count value: "${args[2]}". Must be a number.`,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, errorMessage]);
        return;
      }
    }

    // Add tool execution start message
    const startMessage: ChatMessage = {
      id: `tool-start-${Date.now()}`,
      role: 'assistant',
      content: `🔧 Executing tool: **${toolName}**`,
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, startMessage]);

    // Execute the tool
    try {
      console.log(`[ChatInterface] About to execute tool: ${toolName} with args:`, toolArgs);
      const result = await mcpClient!.executeTool(toolName, toolArgs);
      console.log(`[ChatInterface] Tool execution completed, result:`, result);
      const resultMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Tool "${toolName}" executed successfully:\n\`\`\`json\n${JSON.stringify(result, null, 2)}\n\`\`\``,
        timestamp: new Date(),
        toolResults: [{
          id: Date.now().toString(),
          name: toolName,
          result,
        }],
      };
      setMessages(prev => [...prev, resultMessage]);
    } catch (error) {
      console.error(`[ChatInterface] Tool execution failed:`, error);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Error executing tool "${toolName}": ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    }
  };

  const getStatusIcon = () => {
    switch (connectionStatus.status) {
      case 'connected':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'connecting':
        return <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      default:
        return <div className="w-4 h-4 bg-gray-400 rounded-full" />;
    }
  };

  return (
    <div className="flex h-screen bg-gray-900">
      {/* Sidebar */}
      <div className="w-80 bg-gray-800 border-r border-gray-700 flex flex-col">
        {/* Connection Panel */}
        <div className="p-4 border-b border-gray-700">
          <h2 className="text-lg font-semibold mb-3 text-white">MCP Connection</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Server URL
                </label>
                <input
                  type="text"
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-600 rounded-md text-sm bg-gray-700 text-white placeholder-gray-400"
                  placeholder="http://localhost:3000/mcp"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  OAuth Token
                </label>
                <input
                  type="password"
                  value={oauthToken}
                  onChange={(e) => setOauthToken(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-600 rounded-md text-sm bg-gray-700 text-white placeholder-gray-400"
                  placeholder="Paste your OAuth token here"
                />
                <p className="text-xs text-gray-400 mt-1">
                  Get this token from the OAuth login page after completing GitHub authentication
                </p>
                {oauthToken && (
                  <button
                    onClick={() => setOauthToken('')}
                    className="text-xs text-red-400 hover:text-red-300 mt-1"
                  >
                    Clear token
                  </button>
                )}
              </div>
            <div className="flex items-center gap-2">
              {getStatusIcon()}
              <span className="text-sm text-gray-300">
                {connectionStatus.status}
                {connectionStatus.error && ` - ${connectionStatus.error}`}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleConnect}
                disabled={isConnecting || connectionStatus.status === 'connected'}
                className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-md text-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isConnecting ? 'Connecting...' : 'Connect'}
              </button>
              <button
                onClick={handleDisconnect}
                disabled={connectionStatus.status !== 'connected'}
                className="flex-1 px-3 py-2 bg-gray-600 text-white rounded-md text-sm hover:bg-gray-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Disconnect
              </button>
            </div>
            <div className="mt-2">
              <button
                onClick={() => window.open('http://localhost:3000', '_blank')}
                className="w-full px-3 py-2 bg-green-600 text-white rounded-md text-sm hover:bg-green-500"
              >
                Open OAuth Login
              </button>
            </div>
          </div>
        </div>

        {/* Tools Panel */}
        <div className="flex-1 p-4 overflow-y-auto">
          <h3 className="text-md font-semibold mb-3 flex items-center gap-2 text-white">
            <Wrench className="w-4 h-4" />
            Available Tools
          </h3>
          <div className="space-y-2">
            {tools.length === 0 ? (
              <p className="text-sm text-gray-400">No tools available. Connect to a server first.</p>
            ) : (
              tools.map((tool) => {
                // Parse tool arguments from schema
                const getToolArgs = (tool: MCPTool) => {
                  if (!tool.inputSchema || !tool.inputSchema.properties) {
                    return 'No arguments';
                  }
                  
                  const args = Object.entries(tool.inputSchema.properties).map(([key, prop]: [string, any]) => {
                    const required = tool.inputSchema.required?.includes(key) || false;
                    const type = prop.type || 'any';
                    const description = prop.description || '';
                    const defaultValue = prop.default !== undefined ? ` (default: ${prop.default})` : '';
                    const requiredText = required ? '*' : '';
                    
                    return `${requiredText}${key}: ${type}${defaultValue}${description ? ` - ${description}` : ''}`;
                  });
                  
                  return args.length > 0 ? args.join('\n') : 'No arguments';
                };

                // Get usage example for each tool
                const getUsageExample = (toolName: string) => {
                  switch (toolName) {
                    case 'roll_dice':
                      return '/roll_dice 6 2 true';
                    case 'echo':
                      return '/echo Hello world!';
                    case 'wait':
                      return '/wait 10 2 "Please wait..."';
                    case 'generic_notifier_demo':
                      return '/generic_notifier_demo "Processing" 2 3';
                    default:
                      return `/${toolName} <args>`;
                  }
                };

                const toolArgs = getToolArgs(tool);
                
                return (
                  <div 
                    key={tool.name} 
                    className="p-3 bg-gray-700 rounded-md hover:bg-gray-600 transition-colors group"
                    title={`Arguments:\n${toolArgs}\n\nUsage: ${getUsageExample(tool.name)}`}
                  >
                    <div className="font-medium text-sm text-white">{tool.name}</div>
                    <div className="text-xs text-gray-300 mt-1">{tool.description}</div>
                    
                    {/* Expandable details on click */}
                    <details className="mt-2">
                      <summary className="text-xs text-gray-400 cursor-pointer hover:text-gray-300">
                        Show arguments
                      </summary>
                      <div className="mt-2 p-2 bg-gray-800 rounded text-xs">
                        <div className="text-white font-medium mb-1">Arguments:</div>
                        <div className="text-gray-300 whitespace-pre-line mb-2">
                          {toolArgs}
                        </div>
                        <div className="text-gray-400">
                          Usage: {getUsageExample(tool.name)}
                        </div>
                      </div>
                    </details>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Notifications Panel */}
        <div className="p-4 border-t border-gray-700">
          <h3 className="text-md font-semibold mb-3 text-white">Notifications</h3>
          <div className="space-y-2 max-h-32 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="text-sm text-gray-400">No notifications</p>
            ) : (
              notifications.map((notification) => (
                <div key={notification.id} className="text-xs p-2 bg-gray-700 rounded">
                  <div className="font-medium text-white">{notification.type}</div>
                  <div className="text-gray-300">{notification.message}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-full text-gray-400">
              <div className="text-center">
                <Bot className="w-12 h-12 mx-auto mb-4 text-gray-500" />
                <p>Start a conversation or connect to an MCP server</p>
                <p className="text-sm mt-2">Use /help to see available commands</p>
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`flex gap-3 max-w-3xl ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    message.role === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-600 text-white'
                  }`}>
                    {message.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                  <div className={`rounded-lg px-4 py-2 ${
                    message.role === 'user' 
                      ? 'bg-blue-600 text-white' 
                      : 'bg-gray-800 border border-gray-600 text-white'
                  }`}>
                    <div className="whitespace-pre-wrap">{message.content}</div>
                    {message.toolResults && (
                      <div className="mt-2 text-xs text-gray-300">
                        Tool executed: {message.toolResults.map(tr => tr.name).join(', ')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="border-t border-gray-700 p-4 bg-gray-800">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder={mcpClient ? "Type a message or use /help for commands..." : "Connect to MCP server first..."}
              disabled={!mcpClient}
              className="flex-1 px-4 py-2 border border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 bg-gray-700 text-white placeholder-gray-400"
            />
            <button
              onClick={handleSendMessage}
              disabled={!mcpClient || !input.trim()}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
