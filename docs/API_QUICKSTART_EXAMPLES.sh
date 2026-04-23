#!/bin/bash
#
# AuthentiSign API Quick Start Examples
# Complete workflow from registration to document signing using cURL
#
# Prerequisites:
# - Backend server running on http://localhost:3001
# - bash/zsh shell (Git Bash on Windows, Terminal on Mac/Linux)
# - curl installed
# - jq installed (optional, for pretty JSON: https://stedolan.github.io/jq/)
#
# Usage: 
#   chmod +x API_QUICKSTART_EXAMPLES.sh
#   ./API_QUICKSTART_EXAMPLES.sh
#

BASE_URL="http://localhost:3001/api/v1"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}AuthentiSign API Quick Start${NC}"
echo -e "${BLUE}========================================${NC}\n"

# ============================================
# Step 1: User Registration
# ============================================
echo -e "${GREEN}Step 1: User Registration${NC}"
echo "POST ${BASE_URL}/auth/register"

REGISTER_RESPONSE=$(curl -s -X POST "${BASE_URL}/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "demo@example.com",
    "password": "SecurePass123!",
    "firstName": "Demo",
    "lastName": "User",
    "organizationName": "Demo Corporation"
  }')

echo "$REGISTER_RESPONSE" | jq '.' 2>/dev/null || echo "$REGISTER_RESPONSE"

# Extract tokens
ACCESS_TOKEN=$(echo "$REGISTER_RESPONSE" | jq -r '.tokens.accessToken' 2>/dev/null)
REFRESH_TOKEN=$(echo "$REGISTER_RESPONSE" | jq -r '.tokens.refreshToken' 2>/dev/null)
TENANT_ID=$(echo "$REGISTER_RESPONSE" | jq -r '.user.tenantId' 2>/dev/null)
USER_ID=$(echo "$REGISTER_RESPONSE" | jq -r '.user.id' 2>/dev/null)

if [ "$ACCESS_TOKEN" = "null" ] || [ -z "$ACCESS_TOKEN" ]; then
  echo -e "${RED}❌ Registration failed. Trying login instead...${NC}\n"
  
  # Try login if user already exists
  LOGIN_RESPONSE=$(curl -s -X POST "${BASE_URL}/auth/login" \
    -H "Content-Type: application/json" \
    -d '{
      "email": "demo@example.com",
      "password": "SecurePass123!"
    }')
  
  ACCESS_TOKEN=$(echo "$LOGIN_RESPONSE" | jq -r '.tokens.accessToken' 2>/dev/null)
  REFRESH_TOKEN=$(echo "$LOGIN_RESPONSE" | jq -r '.tokens.refreshToken' 2>/dev/null)
  TENANT_ID=$(echo "$LOGIN_RESPONSE" | jq -r '.user.tenantId' 2>/dev/null)
  USER_ID=$(echo "$LOGIN_RESPONSE" | jq -r '.user.id' 2>/dev/null)
fi

echo -e "${YELLOW}📝 Saved: ACCESS_TOKEN, TENANT_ID, USER_ID${NC}"
echo -e "Access Token: ${ACCESS_TOKEN:0:50}...\n"

# ============================================
# Step 2: Upload Document Asset
# ============================================
echo -e "${GREEN}Step 2: Upload Document Asset${NC}"
echo "POST ${BASE_URL}/document-assets/upload"

# Create a sample PDF if it doesn't exist
SAMPLE_PDF="sample-contract.pdf"

if [ ! -f "$SAMPLE_PDF" ]; then
  echo -e "${YELLOW}Creating sample PDF file...${NC}"
  
  # Generate a simple PDF using echo (this creates a minimal valid PDF)
  cat > "$SAMPLE_PDF" << 'EOF'
%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj
2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj
3 0 obj
<<
/Type /Page
/Parent 2 0 R
/Resources <<
/Font <<
/F1 <<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica
>>
>>
>>
/MediaBox [0 0 612 792]
/Contents 4 0 R
>>
endobj
4 0 obj
<<
/Length 44
>>
stream
BT
/F1 24 Tf
100 700 Td
(Sample Contract) Tj
ET
endstream
endobj
xref
0 5
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000317 00000 n 
trailer
<<
/Size 5
/Root 1 0 R
>>
startxref
410
%%EOF
EOF
  echo -e "${GREEN}✅ Created sample PDF${NC}"
fi

UPLOAD_RESPONSE=$(curl -s -X POST "${BASE_URL}/document-assets/upload" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -F "file=@${SAMPLE_PDF}")

echo "$UPLOAD_RESPONSE" | jq '.' 2>/dev/null || echo "$UPLOAD_RESPONSE"

DOCUMENT_ASSET_ID=$(echo "$UPLOAD_RESPONSE" | jq -r '.id' 2>/dev/null)
echo -e "${YELLOW}📝 Saved: DOCUMENT_ASSET_ID${NC}"
echo -e "Document ID: ${DOCUMENT_ASSET_ID}\n"

# ============================================
# Step 3: Create Template
# ============================================
echo -e "${GREEN}Step 3: Create Template${NC}"
echo "POST ${BASE_URL}/templates"

TEMPLATE_RESPONSE=$(curl -s -X POST "${BASE_URL}/templates" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d "{
    \"name\": \"Demo Employment Contract\",
    \"description\": \"Standard employment agreement with signature fields\",
    \"documentAssetId\": \"${DOCUMENT_ASSET_ID}\",
    \"tags\": [\"employment\", \"demo\"]
  }")

echo "$TEMPLATE_RESPONSE" | jq '.' 2>/dev/null || echo "$TEMPLATE_RESPONSE"

TEMPLATE_ID=$(echo "$TEMPLATE_RESPONSE" | jq -r '.id' 2>/dev/null)
echo -e "${YELLOW}📝 Saved: TEMPLATE_ID${NC}"
echo -e "Template ID: ${TEMPLATE_ID}\n"

# ============================================
# Step 4: Add Signature Field
# ============================================
echo -e "${GREEN}Step 4: Add Signature Field${NC}"
echo "POST ${BASE_URL}/templates/${TEMPLATE_ID}/fields"

FIELD1_RESPONSE=$(curl -s -X POST "${BASE_URL}/templates/${TEMPLATE_ID}/fields" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "SIGNATURE",
    "label": "Employee Signature",
    "recipientLabel": "Employee",
    "page": 1,
    "x": 10,
    "y": 70,
    "width": 30,
    "height": 8,
    "required": true,
    "placeholder": "Sign here"
  }')

echo "$FIELD1_RESPONSE" | jq '.' 2>/dev/null || echo "$FIELD1_RESPONSE"

FIELD1_ID=$(echo "$FIELD1_RESPONSE" | jq -r '.id' 2>/dev/null)
echo -e "${YELLOW}📝 Created signature field: ${FIELD1_ID}${NC}\n"

# ============================================
# Step 5: Add Text Field
# ============================================
echo -e "${GREEN}Step 5: Add Text Field (Name)${NC}"
echo "POST ${BASE_URL}/templates/${TEMPLATE_ID}/fields"

FIELD2_RESPONSE=$(curl -s -X POST "${BASE_URL}/templates/${TEMPLATE_ID}/fields" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "TEXT",
    "label": "Full Name",
    "recipientLabel": "Employee",
    "page": 1,
    "x": 10,
    "y": 20,
    "width": 40,
    "height": 5,
    "required": true,
    "placeholder": "Enter your full name"
  }')

echo "$FIELD2_RESPONSE" | jq '.' 2>/dev/null || echo "$FIELD2_RESPONSE"

FIELD2_ID=$(echo "$FIELD2_RESPONSE" | jq -r '.id' 2>/dev/null)
echo -e "${YELLOW}📝 Created text field: ${FIELD2_ID}${NC}\n"

# ============================================
# Step 6: Publish Template
# ============================================
echo -e "${GREEN}Step 6: Publish Template${NC}"
echo "POST ${BASE_URL}/templates/${TEMPLATE_ID}/publish"

PUBLISH_RESPONSE=$(curl -s -X POST "${BASE_URL}/templates/${TEMPLATE_ID}/publish" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "versionNotes": "Initial version with employee signature and name fields"
  }')

echo "$PUBLISH_RESPONSE" | jq '.' 2>/dev/null || echo "$PUBLISH_RESPONSE"

VERSION_ID=$(echo "$PUBLISH_RESPONSE" | jq -r '.version.id' 2>/dev/null)
echo -e "${YELLOW}📝 Template published - Version ID: ${VERSION_ID}${NC}\n"

# ============================================
# Step 7: Create Envelope
# ============================================
echo -e "${GREEN}Step 7: Create Envelope${NC}"
echo "POST ${BASE_URL}/envelopes"

# Calculate expiration date (30 days from now)
EXPIRES_AT=$(date -u -d "+30 days" +"%Y-%m-%dT%H:%M:%S.000Z" 2>/dev/null || date -u -v+30d +"%Y-%m-%dT%H:%M:%S.000Z")

ENVELOPE_RESPONSE=$(curl -s -X POST "${BASE_URL}/envelopes" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d "{
    \"templateId\": \"${TEMPLATE_ID}\",
    \"subject\": \"Employment Contract - Please Sign\",
    \"message\": \"Please review and sign the attached employment contract at your earliest convenience.\",
    \"expiresAt\": \"${EXPIRES_AT}\"
  }")

echo "$ENVELOPE_RESPONSE" | jq '.' 2>/dev/null || echo "$ENVELOPE_RESPONSE"

ENVELOPE_ID=$(echo "$ENVELOPE_RESPONSE" | jq -r '.id' 2>/dev/null)
echo -e "${YELLOW}📝 Saved: ENVELOPE_ID${NC}"
echo -e "Envelope ID: ${ENVELOPE_ID}\n"

# ============================================
# Step 8: Add Recipient (Signer)
# ============================================
echo -e "${GREEN}Step 8: Add Recipient${NC}"
echo "POST ${BASE_URL}/recipients/envelope/${ENVELOPE_ID}"

RECIPIENT_RESPONSE=$(curl -s -X POST "${BASE_URL}/recipients/envelope/${ENVELOPE_ID}" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Jane Employee",
    "email": "jane.employee@example.com",
    "role": "SIGNER",
    "recipientLabel": "Employee",
    "routingOrder": 1
  }')

echo "$RECIPIENT_RESPONSE" | jq '.' 2>/dev/null || echo "$RECIPIENT_RESPONSE"

RECIPIENT_ID=$(echo "$RECIPIENT_RESPONSE" | jq -r '.id' 2>/dev/null)
echo -e "${YELLOW}📝 Saved: RECIPIENT_ID${NC}"
echo -e "Recipient ID: ${RECIPIENT_ID}\n"

# ============================================
# Step 9: Send Envelope
# ============================================
echo -e "${GREEN}Step 9: Send Envelope${NC}"
echo "POST ${BASE_URL}/envelopes/${ENVELOPE_ID}/send"

SEND_RESPONSE=$(curl -s -X POST "${BASE_URL}/envelopes/${ENVELOPE_ID}/send" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "sendNow": true
  }')

echo "$SEND_RESPONSE" | jq '.' 2>/dev/null || echo "$SEND_RESPONSE"

echo -e "${GREEN}✅ Envelope sent successfully!${NC}"
echo -e "${YELLOW}📧 Signing invitation sent to: jane.employee@example.com${NC}\n"

# Extract signing token (usually sent via email, but we can get it from recipient record)
echo -e "${GREEN}Step 10: Get Signing Token (for demo)${NC}"
echo "GET ${BASE_URL}/recipients/${RECIPIENT_ID}"

RECIPIENT_DETAIL=$(curl -s -X GET "${BASE_URL}/recipients/${RECIPIENT_ID}" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}")

echo "$RECIPIENT_DETAIL" | jq '.' 2>/dev/null || echo "$RECIPIENT_DETAIL"

SIGNING_TOKEN=$(echo "$RECIPIENT_DETAIL" | jq -r '.signingToken' 2>/dev/null)

if [ "$SIGNING_TOKEN" != "null" ] && [ -n "$SIGNING_TOKEN" ]; then
  echo -e "${YELLOW}📝 Signing Token: ${SIGNING_TOKEN:0:50}...${NC}\n"
  
  # ============================================
  # Step 11: Access Signing Session (as recipient)
  # ============================================
  echo -e "${GREEN}Step 11: Access Signing Session (Recipient View)${NC}"
  echo "GET ${BASE_URL}/signing/session/${SIGNING_TOKEN}"
  
  SESSION_RESPONSE=$(curl -s -X GET "${BASE_URL}/signing/session/${SIGNING_TOKEN}")
  
  echo "$SESSION_RESPONSE" | jq '.' 2>/dev/null || echo "$SESSION_RESPONSE"
  echo ""
  
  # ============================================
  # Step 12: Complete Signing (simulate)
  # ============================================
  echo -e "${GREEN}Step 12: Complete Signing${NC}"
  echo "POST ${BASE_URL}/signing/session/${SIGNING_TOKEN}/complete"
  
  # Generate a simple base64 signature image (minimal PNG)
  # In real usage, this would be captured from a signature pad
  SIGNATURE_BASE64="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
  
  COMPLETE_RESPONSE=$(curl -s -X POST "${BASE_URL}/signing/session/${SIGNING_TOKEN}/complete" \
    -H "Content-Type: application/json" \
    -d "{
      \"fields\": [
        {
          \"id\": \"${FIELD1_ID}\",
          \"value\": \"${SIGNATURE_BASE64}\"
        },
        {
          \"id\": \"${FIELD2_ID}\",
          \"value\": \"Jane Employee\"
        }
      ]
    }")
  
  echo "$COMPLETE_RESPONSE" | jq '.' 2>/dev/null || echo "$COMPLETE_RESPONSE"
  
  echo -e "${GREEN}✅ Document signed successfully!${NC}\n"
else
  echo -e "${RED}⚠️  Could not retrieve signing token. Check recipient status.${NC}\n"
fi

# ============================================
# Step 13: Get Envelope Status
# ============================================
echo -e "${GREEN}Step 13: Check Envelope Status${NC}"
echo "GET ${BASE_URL}/envelopes/${ENVELOPE_ID}"

ENVELOPE_STATUS=$(curl -s -X GET "${BASE_URL}/envelopes/${ENVELOPE_ID}" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}")

echo "$ENVELOPE_STATUS" | jq '.' 2>/dev/null || echo "$ENVELOPE_STATUS"

STATUS=$(echo "$ENVELOPE_STATUS" | jq -r '.status' 2>/dev/null)
echo -e "${YELLOW}Current Status: ${STATUS}${NC}\n"

# ============================================
# Summary
# ============================================
echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Summary${NC}"
echo -e "${BLUE}========================================${NC}"
echo -e "User ID:         ${USER_ID}"
echo -e "Tenant ID:       ${TENANT_ID}"
echo -e "Document ID:     ${DOCUMENT_ASSET_ID}"
echo -e "Template ID:     ${TEMPLATE_ID}"
echo -e "Envelope ID:     ${ENVELOPE_ID}"
echo -e "Recipient ID:    ${RECIPIENT_ID}"
echo -e "Status:          ${STATUS}"
echo -e "${BLUE}========================================${NC}\n"

echo -e "${GREEN}✅ Complete workflow executed successfully!${NC}"
echo -e "${YELLOW}Next steps:${NC}"
echo -e "  1. Open Swagger UI: http://localhost:3001/docs"
echo -e "  2. Use Envelope ID to download signed PDF"
echo -e "  3. Check envelope timeline for audit trail"
echo -e "  4. View recipient completion status\n"

# Save IDs to a file for reference
cat > api_test_ids.txt << EOF
# AuthentiSign API Test Session
# Generated: $(date)

ACCESS_TOKEN=${ACCESS_TOKEN}
REFRESH_TOKEN=${REFRESH_TOKEN}
USER_ID=${USER_ID}
TENANT_ID=${TENANT_ID}
DOCUMENT_ASSET_ID=${DOCUMENT_ASSET_ID}
TEMPLATE_ID=${TEMPLATE_ID}
ENVELOPE_ID=${ENVELOPE_ID}
RECIPIENT_ID=${RECIPIENT_ID}
SIGNING_TOKEN=${SIGNING_TOKEN}

# Quick commands:
# Get envelope: curl -H "Authorization: Bearer ${ACCESS_TOKEN}" ${BASE_URL}/envelopes/${ENVELOPE_ID}
# Download PDF: curl -H "Authorization: Bearer ${ACCESS_TOKEN}" ${BASE_URL}/envelopes/${ENVELOPE_ID}/download -o signed.pdf
# View timeline: curl -H "Authorization: Bearer ${ACCESS_TOKEN}" ${BASE_URL}/envelopes/${ENVELOPE_ID}/timeline
EOF

echo -e "${GREEN}📁 IDs saved to: api_test_ids.txt${NC}"
