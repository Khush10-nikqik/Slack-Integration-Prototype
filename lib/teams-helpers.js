/**
 * Teams Helper Functions
 * 
 * This module provides utility functions for Teams integration including:
 * - Workspace member management
 * - Adaptive Card creation
 * - Team and channel operations
 * 
 * These helpers support the main Teams bot functionality by providing
 * reusable components for common operations.
 */

import TeamsInstallation from './models/teams-installation.js';
import Tenant from './models/tenant.js';

/**
 * Get workspace members for a Teams tenant
 * 
 * This function retrieves the list of members for a Teams workspace.
 * Currently uses mock data but should be replaced with Microsoft Graph API
 * calls in production to get actual team members.
 * 
 * @param {string} tenantId - Teams tenant identifier
 * @returns {Promise<Array>} - Array of member objects with id, name, and email
 */
export async function getWorkspaceMembers(tenantId) {
  try {
    // TODO: Replace with Microsoft Graph API call in production
    // This would use the Graph API to get actual team members:
    // GET /teams/{team-id}/members
    
    console.log('Getting workspace members for tenant:', tenantId);
    
    // MOCK DATA: Development placeholder for team members
    // In production, this should call Microsoft Graph API
    const mockMembers = [
      { id: 'user1', name: 'John Doe', email: 'john@example.com' },
      { id: 'user2', name: 'Jane Smith', email: 'jane@example.com' },
      { id: 'user3', name: 'Bob Johnson', email: 'bob@example.com' },
      { id: 'user4', name: 'Alice Brown', email: 'alice@example.com' }
    ];
    
    return mockMembers;
  } catch (error) {
    console.error('Error getting workspace members:', error);
    return [];
  }
}

/**
 * Build Adaptive Card for task creation
 * 
 * Creates an interactive Adaptive Card form for users to create new tasks
 * directly within Teams. The card includes:
 * - Task title and description inputs
 * - Assignee selection dropdown
 * - Priority level selection
 * - Due date picker
 * - Submit and cancel actions
 * 
 * @param {Array} members - Array of team members for assignee selection
 * @returns {Object} - Teams Adaptive Card object ready for sending
 */
export function buildCreateTaskCard(members) {
  // MEMBER CHOICES: Convert member list to dropdown format
  const memberChoices = members.map(member => ({
    title: member.name,
    value: member.id
  }));

  // ADAPTIVE CARD STRUCTURE: Interactive task creation form
  return {
    contentType: 'application/vnd.microsoft.card.adaptive',
    content: {
      type: 'AdaptiveCard',
      version: '1.4',
      body: [
        // CARD HEADER: Title and introduction
        {
          type: 'TextBlock',
          text: '📝 Create New Task',
          size: 'large',
          weight: 'bolder',
          color: 'accent'
        },
        // INSTRUCTIONS: User guidance text
        {
          type: 'TextBlock',
          text: 'Fill in the details below to create a new task:',
          wrap: true,
          spacing: 'medium'
        },
        // TASK TITLE INPUT: Required field
        {
          type: 'Input.Text',
          id: 'taskTitle',
          placeholder: 'Task title',
          spacing: 'medium'
        },
        // TASK DESCRIPTION INPUT: Optional multiline text
        {
          type: 'Input.Text',
          id: 'taskDescription',
          placeholder: 'Task description (optional)',
          isMultiline: true,
          spacing: 'medium'
        },
        // ASSIGNEE SELECTION: Dropdown with team members
        {
          type: 'Input.ChoiceSet',
          id: 'assignee',
          placeholder: 'Select assignee',
          choices: memberChoices,
          spacing: 'medium'
        },
        // PRIORITY SELECTION: Task importance level
        {
          type: 'Input.ChoiceSet',
          id: 'priority',
          placeholder: 'Select priority',
          choices: [
            { title: 'Low', value: 'Low' },
            { title: 'Medium', value: 'Medium' },
            { title: 'High', value: 'High' },
            { title: 'Critical', value: 'Critical' }
          ],
          spacing: 'medium'
        },
        // DUE DATE INPUT: Optional date picker
        {
          type: 'Input.Date',
          id: 'dueDate',
          placeholder: 'Due date (optional)',
          spacing: 'medium'
        }
      ],
      // CARD ACTIONS: Submit and cancel buttons
      actions: [
        {
          type: 'Action.Submit',
          title: 'Create Task',
          data: {
            type: 'createTask'  // Identifier for form submission handling
          }
        },
        {
          type: 'Action.Submit',
          title: 'Cancel',
          data: {
            type: 'cancel'     // Identifier for cancellation handling
          }
        }
      ]
    }
  };
}
