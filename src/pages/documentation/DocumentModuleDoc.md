# Zitrflow Document Module - Admin Guide

Welcome to the Document Module documentation for Admins and Project Managers. This guide outlines how to effectively use the Document versioning and attachment system across Zitrflow.

## 1. Overview
The Document Module allows you to upload, manage, and track versions of files attached to Projects, Tasks, Subtasks, and Stage Instances.
It provides a unified experience across the platform, ensuring that all attachments are centralized, version-controlled, and access-restricted.

## 2. Managing Project Documents
To manage documents for an entire project:
1. Navigate to the **Projects** page and select a project to view its details.
2. Click on the **Documents** tab.
3. Click the **Upload Document** button to add a new file.
4. You will be prompted to provide an initial upload note which describes the file or its purpose.

## 3. Managing Task & Subtask Documents
To attach a document directly to a specific task or subtask:
1. Open the **Task Details Modal** (by clicking a task anywhere on the platform).
2. Navigate to the **Documents** section at the bottom of the task modal.
3. Upload files directly related to the task. These files will be scoped specifically to the task but will still inherit the project's overall permissions.

## 4. Versioning
Instead of uploading multiple files with different names (e.g., `design_v1.pdf`, `design_v2_final.pdf`), use the **Upload Revision** feature.
- Click the "Upload Revision" icon next to any existing document.
- Upload the new file and provide a mandatory note describing what changed.
- The system will increment the version number and keep a history of all past versions.
- You can view past versions and their upload notes by expanding the document row.

## 5. Security & Tracking
- **Download Tracking**: Every time a document is downloaded, the system logs the download event and increments the download counter.
- **Activity Log**: Document creations and revisions are automatically logged in the Activity Log for the project and the global admin feed.
- **Employee Visibility**: Employees will only see documents attached to projects they are assigned to (as an owner, team member, or task assignee).
