export async function generateSlackMessage(taskData) {
  try {
    const prompt = `You are a helpful assistant that creates professional, friendly Slack messages for task assignments. 

Generate a concise, professional Slack message for the following task:

Task Details:
- Task ID: #${taskData.taskId}
- Title: ${taskData.title}
- Description: ${taskData.description || "No description"}
- Status: ${taskData.status}
- Priority: ${taskData.priority}
- Due Date: ${taskData.dueDate || "No due date"}
- Assigned by: ${taskData.assignedByName}
- Assignee: ${taskData.assigneeName}

Requirements:
- Keep it under 300 characters if possible
- Use appropriate emojis for visual appeal
- Make it professional but friendly
- Include the most important information (Task ID, Title, Priority)
- Format for Slack (using *single asterisks* for bold text, not **double**)
- Use *text* for bold, not **text**

Professional message format:
- Start with "Hi, ${taskData.assigneeName}"
- Include Task ID with # symbol
- Include Priority level
- Include Task title
- Include Description (brief)
- Include Due date if available

Examples of correct Slack formatting:
- Hi, ${taskData.assigneeName} 📋 *Task #1234* (High Priority): Fix button - Please review the login issue due by Jan 15
- Hi, ${taskData.assigneeName} 📝 *Task #5678* (Medium Priority): Update documentation - Add API docs for new endpoints due by Jan 20
- Hi, ${taskData.assigneeName} 🔥 *Task #9012* (Critical Priority): Database fix - Resolve connection issue immediately due today

Generate only the Slack message, no additional text:`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.5,
        max_tokens: 150,
      }),
    });

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.statusText}`);
    }

    const data = await response.json();
    let aiMessage = data.choices[0]?.message?.content?.trim();
    
    // Post-process to fix markdown formatting for Slack
    if (aiMessage) {
      // Replace **double asterisks** with *single asterisks* for Slack
      aiMessage = aiMessage.replace(/\*\*(.*?)\*\*/g, '*$1*');
      
      // Remove any extra newlines and clean up
      aiMessage = aiMessage.replace(/\n+/g, ' ').trim();
    }
    
    return aiMessage || `🆕 Task #${taskData.taskId}: ${taskData.title} (${taskData.priority} Priority)`;

  } catch (error) {
    console.error('Error generating AI message:', error);
    // Fallback to template if AI fails
    return `🆕 Task #${taskData.taskId}: ${taskData.title} (${taskData.priority} Priority)`;
  }
}
