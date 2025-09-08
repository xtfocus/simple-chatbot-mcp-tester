# Testing the Simple Chatbot

## Setup Instructions

1. **Start the MCP Server** (in a separate terminal):
   ```bash
   cd ../mcp-server
   npm run dev
   ```
   This will start the server on `http://localhost:3000`

2. **Start the Simple Chatbot** (in another terminal):
   ```bash
   cd simple-chatbot
   npm run dev
   ```
   This will start the chatbot on `http://localhost:3002`

3. **Open the Chatbot Interface**:
   - Go to `http://localhost:3002`
   - You should see the chat interface with connection panel on the left

## Testing Steps

1. **Complete OAuth Authentication**:
   - First, click "Open OAuth Login" button to open the MCP server login page
   - Complete the GitHub OAuth flow in the new tab
   - You should be redirected back to the MCP server with a success message
   - **Copy the MCP token** (starts with `mcp_at_`) by clicking the "Copy MCP Token" button

2. **Connect to MCP Server**:
   - Paste the MCP token in the "OAuth Token" field in the chatbot interface
   - The server URL should be pre-filled with `http://localhost:3000/mcp`
   - Click "Connect" button
   - You should see the status change to "connected"
   - Available tools should appear in the left panel

3. **Test Tool Discovery**:
   - Type `/list` in the chat input
   - You should see a list of available tools (echo, roll_dice, wait, etc.)

4. **Test Tool Execution**:
   - Type `/echo` to execute the echo tool
   - Type `/roll_dice` to roll some dice
   - Type `/wait` to test the wait tool with progress notifications

5. **Test Notifications**:
   - When executing tools like `wait` or `roll_dice`, you should see progress notifications in the bottom panel
   - The notifications should update in real-time

## Expected Tools

Your MCP server should provide these tools:
- `echo` - Echo a message
- `roll_dice` - Roll dice with progress notifications
- `wait` - Wait with progress updates
- `generic_notifier_demo` - Demo notification capabilities
- `adminInfo` - Get admin information
- `githubUserInfo` - Get GitHub user info (requires auth)

## Troubleshooting

- **Connection fails**: Make sure the MCP server is running on port 3000
- **No tools appear**: Check that the server is properly configured and running
- **Tool execution fails**: Check the browser console for error messages
- **Notifications not working**: Verify SSE connection is established

## Features to Test

- ✅ Server connection/disconnection
- ✅ Tool discovery and listing
- ✅ Tool execution with results
- ✅ Real-time notifications
- ✅ Progress updates during tool execution
- ✅ Error handling for failed connections
- ✅ Error handling for failed tool execution
