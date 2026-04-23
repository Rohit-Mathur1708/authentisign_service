# API Documentation Index

This directory contains comprehensive API documentation and guides for the AuthentiSign platform.

---

## 📚 Documentation Files

### 1. **[API Getting Started Guide](API_GETTING_STARTED_GUIDE.md)** ⭐ START HERE

**Best for:** New developers, first-time API users

Comprehensive step-by-step tutorial covering the complete workflow:

- User registration and authentication
- Document upload
- Template creation with fields
- Envelope creation and sending
- Document signing workflow
- Downloading signed documents

**Includes:**

- Detailed endpoint descriptions
- Request/response examples with all fields explained
- Common error handling
- Best practices
- Quick reference section

**Read this if:** You want a detailed walkthrough of every API endpoint with full explanations.

---

### 2. **[API Quick Reference](API_QUICK_REFERENCE.md)** ⚡ QUICK LOOKUP

**Best for:** Experienced developers, quick lookups

One-page cheat sheet with:

- All endpoints with minimal syntax
- Field types and status values
- cURL examples
- Common patterns (sequential/parallel signing)
- Error format reference

**Read this if:** You know what you want to do and just need the endpoint and payload structure.

---

### 3. **[API Quickstart Examples - Bash](API_QUICKSTART_EXAMPLES.sh)** 🚀 RUN & TEST

**Best for:** Mac/Linux users, automation testing

Executable bash script that:

- Runs complete workflow automatically
- Creates sample data
- Demonstrates all major endpoints
- Saves IDs for later use
- Generates test session file

**Usage:**

```bash
chmod +x API_QUICKSTART_EXAMPLES.sh
./API_QUICKSTART_EXAMPLES.sh
```

**Requirements:** bash, curl, jq (optional)

---

### 4. **[API Quickstart Examples - PowerShell](API_QUICKSTART_EXAMPLES.ps1)** 🪟 WINDOWS

**Best for:** Windows users

PowerShell version of the quickstart script:

- Same functionality as bash version
- Native Windows PowerShell
- No additional tools required (uses Invoke-RestMethod)

**Usage:**

```powershell
.\API_QUICKSTART_EXAMPLES.ps1
```

**Requirements:** PowerShell 5.0+

---

### 5. **[API Documentation](API_DOCUMENTATION.md)** 📖 COMPLETE REFERENCE

**Best for:** Complete API reference

Comprehensive API documentation covering:

- All endpoints with detailed descriptions
- Authentication methods (JWT, API Keys)
- Full request/response schemas
- Pagination and filtering
- Error codes and handling

**Read this if:** You need the official, complete API reference documentation.

---

### 6. **[Signing Workflow](SIGNING_WORKFLOW.md)** 🔐 WORKFLOW DETAILS

**Best for:** Understanding the signing process

Deep dive into document signing workflow:

- Template lifecycle (draft → published)
- Envelope states and transitions
- Recipient routing and sequencing
- Signing session mechanics
- Completion and audit trail

**Read this if:** You need to understand the business logic behind document signing.

---

### 7. **[Technical Documentation](technical-documentation.md)** 🏗️ ARCHITECTURE

**Best for:** System architects, senior developers

2,183-line comprehensive technical reference:

- System architecture
- Database schema
- Security implementation
- Module breakdown
- Infrastructure setup

**Read this if:** You need deep technical understanding of the platform internals.

---

## 🎯 Usage Scenarios

### "I'm new to the API and want to get started"

1. Start with **[API Getting Started Guide](API_GETTING_STARTED_GUIDE.md)**
2. Run **[API Quickstart Examples](API_QUICKSTART_EXAMPLES.sh)** (or `.ps1` on Windows)
3. Open **Swagger UI** at `http://localhost:3001/docs`
4. Keep **[API Quick Reference](API_QUICK_REFERENCE.md)** handy

### "I need to implement document signing in my app"

1. Read **[Signing Workflow](SIGNING_WORKFLOW.md)** for business logic
2. Review **[API Getting Started Guide](API_GETTING_STARTED_GUIDE.md)** Steps 7-12
3. Use **[API Quick Reference](API_QUICK_REFERENCE.md)** for endpoint syntax
4. Test with **Postman** collections in `postman/` directory

### "I want to automate testing"

1. Use **[API Quickstart Examples](API_QUICKSTART_EXAMPLES.sh)** as template
2. Modify for your test scenarios
3. Integrate with CI/CD pipeline
4. Check **[API Documentation](API_DOCUMENTATION.md)** for edge cases

### "I need to understand system architecture"

1. Read **[Technical Documentation](technical-documentation.md)**
2. Review **[System Architecture](SYSTEM_ARCHITECTURE.md)**
3. Check **[Database Documentation](DATABASE_DOCUMENTATION.md)**
4. See **[Project Structure](PROJECT_STRUCTURE.md)**

---

## 🛠️ Testing Tools

### Swagger UI

**URL:** `http://localhost:3001/docs`  
**Features:**

- Interactive API testing
- Auto-generated from code
- Try endpoints directly in browser
- See all schemas and examples

### Postman Collections

**Location:** `postman/` directory

Available collections:

- **`authentisign-e2e.postman_collection.json`** - End-to-end workflow
- **`authentisign-full-api.postman_collection.json`** - All endpoints

Environments:

- **`authentisign-local.postman_environment.json`** - Local dev
- **`authentisign-staging.postman_environment.json`** - Staging

**Import:** File → Import → Select collection/environment JSON

### Scripts

- **Bash:** `API_QUICKSTART_EXAMPLES.sh` (Mac/Linux)
- **PowerShell:** `API_QUICKSTART_EXAMPLES.ps1` (Windows)

---

## 🔑 Quick Start (3 Steps)

### 1. Start Backend

```bash
# From project root
cd apps/backend
npm run dev
```

Backend runs at: `http://localhost:3001`

### 2. Open Swagger Docs

Visit: `http://localhost:3001/docs`

### 3. Run Example Script

**Mac/Linux:**

```bash
cd docs
chmod +x API_QUICKSTART_EXAMPLES.sh
./API_QUICKSTART_EXAMPLES.sh
```

**Windows:**

```powershell
cd docs
.\API_QUICKSTART_EXAMPLES.ps1
```

---

## 📊 API Workflow Overview

```
┌─────────────────────────────────────────────────────────┐
│                    REGISTRATION/LOGIN                    │
│  POST /auth/register → Get access token                 │
│  POST /auth/login    → Get access token                 │
└───────────────────┬─────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────┐
│                   TEMPLATE CREATION                      │
│  1. POST /document-assets/upload → documentAssetId      │
│  2. POST /templates → templateId                         │
│  3. POST /templates/:id/fields (repeat for each field)  │
│  4. POST /templates/:id/publish                          │
└───────────────────┬─────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────┐
│                   ENVELOPE WORKFLOW                      │
│  5. POST /envelopes → envelopeId                         │
│  6. POST /recipients/envelope/:id (for each recipient)  │
│  7. POST /envelopes/:id/send                             │
└───────────────────┬─────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────┐
│                  RECIPIENT SIGNING                       │
│  8. [Email sent to recipient with signing link]         │
│  9. GET /signing/session/:token                          │
│ 10. POST /signing/session/:token/complete                │
└───────────────────┬─────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────┐
│                 COMPLETION & DOWNLOAD                    │
│ 11. GET /envelopes/:id (check status)                   │
│ 12. GET /envelopes/:id/download (get signed PDF)        │
│ 13. GET /envelopes/:id/timeline (audit trail)           │
└─────────────────────────────────────────────────────────┘
```

---

## 🔐 Authentication Quick Guide

### Option 1: JWT Bearer Token (Primary)

```bash
# 1. Register or Login
POST /auth/login
{ "email": "user@example.com", "password": "Pass123!" }

# 2. Get access token from response
{ "tokens": { "accessToken": "eyJ..." } }

# 3. Use in all requests
Authorization: Bearer eyJ...
```

### Option 2: API Key (Service-to-Service)

```bash
# 1. Create API key
POST /api-keys
{ "name": "Integration Key" }

# 2. Get key from response
{ "key": "ask_..." }

# 3. Use in all requests
X-API-Key: ask_...
```

---

## 📝 Common Use Cases

### Use Case 1: HR Onboarding

**Goal:** Send employment contract for new hire to sign

**Steps:**

1. Create template: "Employment Contract"
2. Add fields: Signature, Name, Date, Checkbox (terms)
3. Publish template
4. For each new hire:
   - Create envelope from template
   - Add recipient (employee)
   - Send envelope
   - Employee signs via email link
   - Download completed contract

**See:** [API Getting Started Guide](API_GETTING_STARTED_GUIDE.md) - Complete walkthrough

---

### Use Case 2: Multi-Party Agreement

**Goal:** Contract requiring signatures from employee and manager

**Steps:**

1. Create envelope with document
2. Add recipient 1: Employee (routingOrder: 1)
3. Add recipient 2: Manager (routingOrder: 2)
4. Send envelope
5. Employee signs first
6. After employee completes, manager receives invitation
7. Manager signs
8. Contract completed

**See:** [Signing Workflow](SIGNING_WORKFLOW.md) - Section on routing

---

### Use Case 3: Bulk Document Sending

**Goal:** Send same contract to 100 employees

**Steps:**

1. Create and publish template once
2. For each employee:

   ```bash
   # Create envelope
   POST /envelopes { "templateId": "..." }

   # Add recipient
   POST /recipients/envelope/:id { employee details }

   # Send
   POST /envelopes/:id/send
   ```

3. Track completion via webhooks or polling

**See:** [API Documentation](API_DOCUMENTATION.md) - Webhooks section

---

## 🐛 Troubleshooting

### "401 Unauthorized"

- Check access token is valid and not expired
- Use `POST /auth/refresh` to get new token
- Ensure `Authorization: Bearer <token>` header is present

### "403 Forbidden"

- User lacks required permission
- Check user's role permissions via `GET /roles/:roleId/permissions`
- Assign permission via `POST /roles/:roleId/permissions`

### "Cannot send envelope - missing documents"

- Envelope must have at least one document attached
- Use `POST /recipients/envelope/:id` to add document
- Check `GET /envelopes/:id` to verify documents present

### "Field validation failed"

- Required fields missing
- Check field types match expected values (e.g., valid base64 for signatures)
- Verify all required fields have values

**Full guide:** [TROUBLESHOOTING.md](TROUBLESHOOTING.md)

---

## 📞 Additional Resources

- **Developer Guide:** [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md)
- **Installation:** [INSTALLATION_GUIDE.md](INSTALLATION_GUIDE.md)
- **Deployment:** [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)
- **Database Schema:** [DATABASE_DOCUMENTATION.md](DATABASE_DOCUMENTATION.md)
- **System Architecture:** [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md)
- **Production Readiness:** [PRODUCTION_READINESS_PLAN.md](PRODUCTION_READINESS_PLAN.md)

---

## 🎓 Learning Path

### Beginner

1. ✅ [API Getting Started Guide](API_GETTING_STARTED_GUIDE.md)
2. ✅ Run [Quickstart Examples](API_QUICKSTART_EXAMPLES.sh)
3. ✅ Explore Swagger UI
4. ✅ Import Postman collections

### Intermediate

1. ✅ [Signing Workflow](SIGNING_WORKFLOW.md)
2. ✅ [API Documentation](API_DOCUMENTATION.md)
3. ✅ Implement basic integration
4. ✅ Set up webhooks

### Advanced

1. ✅ [Technical Documentation](technical-documentation.md)
2. ✅ [System Architecture](SYSTEM_ARCHITECTURE.md)
3. ✅ [Database Documentation](DATABASE_DOCUMENTATION.md)
4. ✅ Custom integration patterns

---

## 🤝 Contributing

When adding new API endpoints or modifying existing ones:

1. Update [API_DOCUMENTATION.md](API_DOCUMENTATION.md)
2. Add examples to [API_GETTING_STARTED_GUIDE.md](API_GETTING_STARTED_GUIDE.md)
3. Update [API_QUICK_REFERENCE.md](API_QUICK_REFERENCE.md)
4. Add to Postman collections
5. Update Swagger annotations in source code

---

## 📅 Document Version Info

| Document                       | Last Updated | Version |
| ------------------------------ | ------------ | ------- |
| API Getting Started Guide      | 2026-04-06   | 1.0     |
| API Quick Reference            | 2026-04-06   | 1.0     |
| API Quickstart Examples (bash) | 2026-04-06   | 1.0     |
| API Quickstart Examples (ps1)  | 2026-04-06   | 1.0     |
| API Documentation              | Various      | 1.0     |

---

**Need help?** Open an issue or check [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
