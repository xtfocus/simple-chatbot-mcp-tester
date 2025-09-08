import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { 
  ProgressNotificationSchema, 
  ListToolsResultSchema, 
  CallToolResultSchema,
  CancelledNotificationSchema,
  LoggingMessageNotificationSchema,
  ResourceUpdatedNotificationSchema,
  ResourceListChangedNotificationSchema,
  ToolListChangedNotificationSchema,
  PromptListChangedNotificationSchema
} from '@modelcontextprotocol/sdk/types.js';
import type { ChatMessage, MCPTool, ConnectionStatus, Notification } from '@/types/mcp';

export class MCPClient {
  private client: Client | null = null;
  private transport: StreamableHTTPClientTransport | null = null;
  private serverUrl: string = '';
  private onStatusChange?: (status: ConnectionStatus) => void;
  private onNotification?: (notification: Notification) => void;
  private onToolsChange?: (tools: MCPTool[]) => void;

  constructor(
    onStatusChange?: (status: ConnectionStatus) => void,
    onNotification?: (notification: Notification) => void,
    onToolsChange?: (tools: MCPTool[]) => void
  ) {
    this.onStatusChange = onStatusChange;
    this.onNotification = onNotification;
    this.onToolsChange = onToolsChange;
  }

  async connect(serverUrl: string, oauthToken?: string): Promise<void> {
    this.serverUrl = serverUrl;
    this.updateStatus({ status: 'connecting' });

    try {
      // Create MCP client
      this.client = new Client(
        {
          name: 'simple-chatbot',
          version: '1.0.0',
        },
        {
          capabilities: {
            sampling: {},
            roots: {
              listChanged: true,
            },
          },
        }
      );

      // Create Streamable HTTP transport with OAuth token if provided
      const headers: HeadersInit = {
        'Accept': 'text/event-stream, application/json',
        'Content-Type': 'application/json',
      };
      if (oauthToken) {
        headers['Authorization'] = `Bearer ${oauthToken}`;
      }

      this.transport = new StreamableHTTPClientTransport(new URL(serverUrl), {
        fetch: (url, init) => fetch(url, { ...init, headers: { ...init?.headers, ...headers } }),
      });

      // Set up notification handlers for non-progress notifications
      const notificationSchemas = [
        CancelledNotificationSchema,
        LoggingMessageNotificationSchema,
        ResourceUpdatedNotificationSchema,
        ResourceListChangedNotificationSchema,
        ToolListChangedNotificationSchema,
        PromptListChangedNotificationSchema,
      ];

      notificationSchemas.forEach((schema) => {
        this.client!.setNotificationHandler(schema, (notification) => {
          console.log('Received notification:', notification);
          
          // Determine notification type based on method
          let type: 'progress' | 'info' | 'error' | 'success' = 'info';
          let message = String(notification.method);
          
          if (String(notification.method) === 'notifications/cancelled') {
            type = 'error';
            message = 'Operation cancelled';
          } else if (String(notification.method) === 'logging/message') {
            type = (notification.params as any)?.level === 'error' ? 'error' : 'info';
            message = (notification.params as any)?.message || 'Log message';
          } else if (String(notification.method).includes('changed')) {
            type = 'info';
            message = `${notification.method} - List updated`;
          }
          
          this.onNotification?.({
            id: Date.now().toString(),
            type,
            message,
            data: notification.params,
            timestamp: new Date(),
          });
        });
      });

      this.client.fallbackNotificationHandler = (notification) => {
        console.log('Fallback notification:', notification);
        this.onNotification?.({
          id: Date.now().toString(),
          type: 'info',
          message: notification.method,
          data: notification,
          timestamp: new Date(),
        });
        return Promise.resolve();
      };

      // Connect to server
      await this.client.connect(this.transport);

      // Get server capabilities and tools
      const capabilities = this.client.getServerCapabilities();
      if (capabilities?.tools) {
        await this.loadTools();
      }

      this.updateStatus({ status: 'connected' });
    } catch (error) {
      console.error('Failed to connect to MCP server:', error);
      this.updateStatus({ 
        status: 'error', 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    try {
      await this.client?.close();
      this.client = null;
      this.transport = null;
      
      // Clear any stored tokens if needed
      if (typeof window !== 'undefined') {
        localStorage.removeItem(`mcp-tokens-${this.serverUrl}`);
      }
      
      this.updateStatus({ status: 'disconnected' });
    } catch (error) {
      console.error('Error disconnecting:', error);
    }
  }

  async loadTools(): Promise<MCPTool[]> {
    if (!this.client) {
      throw new Error('Not connected to MCP server');
    }

    try {
      const response = await this.client.request({
        method: 'tools/list',
        params: {},
      }, ListToolsResultSchema);

      const tools: MCPTool[] = (response as any).tools?.map((tool: any) => ({
        name: tool.name,
        description: tool.description || '',
        inputSchema: tool.inputSchema,
      })) || [];

      this.onToolsChange?.(tools);
      return tools;
    } catch (error) {
      console.error('Failed to load tools:', error);
      throw error;
    }
  }

  async executeTool(name: string, arguments_: Record<string, any>): Promise<any> {
    console.log(`[MCPClient] executeTool called with name: ${name}, args:`, arguments_);
    
    if (!this.client) {
      throw new Error('Not connected to MCP server');
    }

    try {
      console.log(`[MCPClient] Making request for tool: ${name}`);
      
      const response = await this.client.request({
        method: 'tools/call',
        params: {
          name,
          arguments: arguments_,
        },
      }, CallToolResultSchema, {
        // Enable progress notifications by adding onprogress handler
        onprogress: (params: any) => {
          console.log('[MCPClient] Progress notification received in onprogress callback:', params);
          console.log('[MCPClient] Calling onNotification with:', {
            type: 'progress',
            message: params.message || 'Progress update',
            data: params,
          });
          
          this.onNotification?.({
            id: Date.now().toString(),
            type: 'progress',
            message: params.message || 'Progress update',
            data: params,
            timestamp: new Date(),
          });
        },
        // Reset timeout on progress notifications
        resetTimeoutOnProgress: true,
      });

      console.log(`[MCPClient] Tool ${name} execution completed, response:`, response);
      return response;
    } catch (error) {
      console.error(`[MCPClient] Failed to execute tool ${name}:`, error);
      throw error;
    }
  }

  private updateStatus(status: ConnectionStatus): void {
    this.onStatusChange?.(status);
  }

  get isConnected(): boolean {
    return this.client !== null;
  }

  get currentServerUrl(): string {
    return this.serverUrl;
  }
}
