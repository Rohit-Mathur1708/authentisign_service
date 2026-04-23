# AuthentiSign API Quick Start Examples (PowerShell)
# Complete workflow from registration to document signing
#
# Prerequisites:
# - Backend server running on http://localhost:3001
# - PowerShell 5.0 or higher
#
# Usage: 
#   .\API_QUICKSTART_EXAMPLES.ps1
#

$BaseUrl = "http://localhost:3001/api/v1"

Write-Host "========================================" -ForegroundColor Blue
Write-Host "AuthentiSign API Quick Start" -ForegroundColor Blue
Write-Host "========================================`n" -ForegroundColor Blue

# ============================================
# Step 1: User Registration
# ============================================
Write-Host "Step 1: User Registration" -ForegroundColor Green
Write-Host "POST $BaseUrl/auth/register"

$registerBody = @{
    email = "demo@example.com"
    password = "SecurePass123!"
    firstName = "Demo"
    lastName = "User"
    organizationName = "Demo Corporation"
} | ConvertTo-Json

try {
    $registerResponse = Invoke-RestMethod -Uri "$BaseUrl/auth/register" `
        -Method Post `
        -ContentType "application/json" `
        -Body $registerBody `
        -ErrorAction Stop
    
    $registerResponse | ConvertTo-Json -Depth 10
    
    $AccessToken = $registerResponse.tokens.accessToken
    $RefreshToken = $registerResponse.tokens.refreshToken
    $TenantId = $registerResponse.user.tenantId
    $UserId = $registerResponse.user.id
}
catch {
    Write-Host "Registration failed (user may already exist). Trying login..." -ForegroundColor Yellow
    
    # Try login if user exists
    $loginBody = @{
        email = "demo@example.com"
        password = "SecurePass123!"
    } | ConvertTo-Json
    
    $loginResponse = Invoke-RestMethod -Uri "$BaseUrl/auth/login" `
        -Method Post `
        -ContentType "application/json" `
        -Body $loginBody
    
    $loginResponse | ConvertTo-Json -Depth 10
    
    $AccessToken = $loginResponse.tokens.accessToken
    $RefreshToken = $loginResponse.tokens.refreshToken
    $TenantId = $loginResponse.user.tenantId
    $UserId = $loginResponse.user.id
}

Write-Host "`nSaved: ACCESS_TOKEN, TENANT_ID, USER_ID" -ForegroundColor Yellow
Write-Host "Access Token: $($AccessToken.Substring(0, [Math]::Min(50, $AccessToken.Length)))...`n"

# ============================================
# Step 2: Upload Document Asset
# ============================================
Write-Host "Step 2: Upload Document Asset" -ForegroundColor Green
Write-Host "POST $BaseUrl/document-assets/upload"

# Create a minimal valid PDF
$samplePdf = "sample-contract.pdf"

if (-not (Test-Path $samplePdf)) {
    Write-Host "Creating sample PDF file..." -ForegroundColor Yellow
    
    $pdfContent = @"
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
"@
    
    [System.IO.File]::WriteAllText($samplePdf, $pdfContent)
    Write-Host "Created sample PDF" -ForegroundColor Green
}

# Upload using multipart/form-data
$filePath = (Resolve-Path $samplePdf).Path
$fileBytes = [System.IO.File]::ReadAllBytes($filePath)
$fileName = [System.IO.Path]::GetFileName($filePath)

$boundary = [System.Guid]::NewGuid().ToString()
$LF = "`r`n"

$bodyLines = @(
    "--$boundary",
    "Content-Disposition: form-data; name=`"file`"; filename=`"$fileName`"",
    "Content-Type: application/pdf$LF",
    [System.Text.Encoding]::GetEncoding("iso-8859-1").GetString($fileBytes),
    "--$boundary--$LF"
) -join $LF

$uploadResponse = Invoke-RestMethod -Uri "$BaseUrl/document-assets/upload" `
    -Method Post `
    -ContentType "multipart/form-data; boundary=$boundary" `
    -Headers @{ Authorization = "Bearer $AccessToken" } `
    -Body $bodyLines

$uploadResponse | ConvertTo-Json -Depth 10

$DocumentAssetId = $uploadResponse.id
Write-Host "`nSaved: DOCUMENT_ASSET_ID" -ForegroundColor Yellow
Write-Host "Document ID: $DocumentAssetId`n"

# ============================================
# Step 3: Create Template
# ============================================
Write-Host "Step 3: Create Template" -ForegroundColor Green
Write-Host "POST $BaseUrl/templates"

$templateBody = @{
    name = "Demo Employment Contract"
    description = "Standard employment agreement with signature fields"
    documentAssetId = $DocumentAssetId
    tags = @("employment", "demo")
} | ConvertTo-Json

$templateResponse = Invoke-RestMethod -Uri "$BaseUrl/templates" `
    -Method Post `
    -ContentType "application/json" `
    -Headers @{ Authorization = "Bearer $AccessToken" } `
    -Body $templateBody

$templateResponse | ConvertTo-Json -Depth 10

$TemplateId = $templateResponse.id
Write-Host "`nSaved: TEMPLATE_ID" -ForegroundColor Yellow
Write-Host "Template ID: $TemplateId`n"

# ============================================
# Step 4: Add Signature Field
# ============================================
Write-Host "Step 4: Add Signature Field" -ForegroundColor Green
Write-Host "POST $BaseUrl/templates/$TemplateId/fields"

$field1Body = @{
    type = "SIGNATURE"
    label = "Employee Signature"
    recipientLabel = "Employee"
    page = 1
    x = 10
    y = 70
    width = 30
    height = 8
    required = $true
    placeholder = "Sign here"
} | ConvertTo-Json

$field1Response = Invoke-RestMethod -Uri "$BaseUrl/templates/$TemplateId/fields" `
    -Method Post `
    -ContentType "application/json" `
    -Headers @{ Authorization = "Bearer $AccessToken" } `
    -Body $field1Body

$field1Response | ConvertTo-Json -Depth 10

$Field1Id = $field1Response.id
Write-Host "`nCreated signature field: $Field1Id`n" -ForegroundColor Yellow

# ============================================
# Step 5: Add Text Field
# ============================================
Write-Host "Step 5: Add Text Field (Name)" -ForegroundColor Green
Write-Host "POST $BaseUrl/templates/$TemplateId/fields"

$field2Body = @{
    type = "TEXT"
    label = "Full Name"
    recipientLabel = "Employee"
    page = 1
    x = 10
    y = 20
    width = 40
    height = 5
    required = $true
    placeholder = "Enter your full name"
} | ConvertTo-Json

$field2Response = Invoke-RestMethod -Uri "$BaseUrl/templates/$TemplateId/fields" `
    -Method Post `
    -ContentType "application/json" `
    -Headers @{ Authorization = "Bearer $AccessToken" } `
    -Body $field2Body

$field2Response | ConvertTo-Json -Depth 10

$Field2Id = $field2Response.id
Write-Host "`nCreated text field: $Field2Id`n" -ForegroundColor Yellow

# ============================================
# Step 6: Publish Template
# ============================================
Write-Host "Step 6: Publish Template" -ForegroundColor Green
Write-Host "POST $BaseUrl/templates/$TemplateId/publish"

$publishBody = @{
    versionNotes = "Initial version with employee signature and name fields"
} | ConvertTo-Json

$publishResponse = Invoke-RestMethod -Uri "$BaseUrl/templates/$TemplateId/publish" `
    -Method Post `
    -ContentType "application/json" `
    -Headers @{ Authorization = "Bearer $AccessToken" } `
    -Body $publishBody

$publishResponse | ConvertTo-Json -Depth 10

$VersionId = $publishResponse.version.id
Write-Host "`nTemplate published - Version ID: $VersionId`n" -ForegroundColor Yellow

# ============================================
# Step 7: Create Envelope
# ============================================
Write-Host "Step 7: Create Envelope" -ForegroundColor Green
Write-Host "POST $BaseUrl/envelopes"

$expiresAt = (Get-Date).AddDays(30).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss.fffZ")

$envelopeBody = @{
    templateId = $TemplateId
    subject = "Employment Contract - Please Sign"
    message = "Please review and sign the attached employment contract at your earliest convenience."
    expiresAt = $expiresAt
} | ConvertTo-Json

$envelopeResponse = Invoke-RestMethod -Uri "$BaseUrl/envelopes" `
    -Method Post `
    -ContentType "application/json" `
    -Headers @{ Authorization = "Bearer $AccessToken" } `
    -Body $envelopeBody

$envelopeResponse | ConvertTo-Json -Depth 10

$EnvelopeId = $envelopeResponse.id
Write-Host "`nSaved: ENVELOPE_ID" -ForegroundColor Yellow
Write-Host "Envelope ID: $EnvelopeId`n"

# ============================================
# Step 8: Add Recipient
# ============================================
Write-Host "Step 8: Add Recipient" -ForegroundColor Green
Write-Host "POST $BaseUrl/recipients/envelope/$EnvelopeId"

$recipientBody = @{
    name = "Jane Employee"
    email = "jane.employee@example.com"
    role = "SIGNER"
    recipientLabel = "Employee"
    routingOrder = 1
} | ConvertTo-Json

$recipientResponse = Invoke-RestMethod -Uri "$BaseUrl/recipients/envelope/$EnvelopeId" `
    -Method Post `
    -ContentType "application/json" `
    -Headers @{ Authorization = "Bearer $AccessToken" } `
    -Body $recipientBody

$recipientResponse | ConvertTo-Json -Depth 10

$RecipientId = $recipientResponse.id
Write-Host "`nSaved: RECIPIENT_ID" -ForegroundColor Yellow
Write-Host "Recipient ID: $RecipientId`n"

# ============================================
# Step 9: Send Envelope
# ============================================
Write-Host "Step 9: Send Envelope" -ForegroundColor Green
Write-Host "POST $BaseUrl/envelopes/$EnvelopeId/send"

$sendBody = @{
    sendNow = $true
} | ConvertTo-Json

$sendResponse = Invoke-RestMethod -Uri "$BaseUrl/envelopes/$EnvelopeId/send" `
    -Method Post `
    -ContentType "application/json" `
    -Headers @{ Authorization = "Bearer $AccessToken" } `
    -Body $sendBody

$sendResponse | ConvertTo-Json -Depth 10

Write-Host "`nEnvelope sent successfully!" -ForegroundColor Green
Write-Host "Signing invitation sent to: jane.employee@example.com`n" -ForegroundColor Yellow

# ============================================
# Step 10: Get Signing Token
# ============================================
Write-Host "Step 10: Get Signing Token (for demo)" -ForegroundColor Green
Write-Host "GET $BaseUrl/recipients/$RecipientId"

$recipientDetail = Invoke-RestMethod -Uri "$BaseUrl/recipients/$RecipientId" `
    -Method Get `
    -Headers @{ Authorization = "Bearer $AccessToken" }

$recipientDetail | ConvertTo-Json -Depth 10

$SigningToken = $recipientDetail.signingToken

if ($SigningToken) {
    Write-Host "`nSigning Token: $($SigningToken.Substring(0, [Math]::Min(50, $SigningToken.Length)))...`n" -ForegroundColor Yellow
    
    # ============================================
    # Step 11: Access Signing Session
    # ============================================
    Write-Host "Step 11: Access Signing Session (Recipient View)" -ForegroundColor Green
    Write-Host "GET $BaseUrl/signing/session/$SigningToken"
    
    $sessionResponse = Invoke-RestMethod -Uri "$BaseUrl/signing/session/$SigningToken" `
        -Method Get
    
    $sessionResponse | ConvertTo-Json -Depth 10
    Write-Host ""
    
    # ============================================
    # Step 12: Complete Signing
    # ============================================
    Write-Host "Step 12: Complete Signing" -ForegroundColor Green
    Write-Host "POST $BaseUrl/signing/session/$SigningToken/complete"
    
    # Minimal base64 PNG signature
    $signatureBase64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
    
    $completeBody = @{
        fields = @(
            @{
                id = $Field1Id
                value = $signatureBase64
            },
            @{
                id = $Field2Id
                value = "Jane Employee"
            }
        )
    } | ConvertTo-Json -Depth 10
    
    $completeResponse = Invoke-RestMethod -Uri "$BaseUrl/signing/session/$SigningToken/complete" `
        -Method Post `
        -ContentType "application/json" `
        -Body $completeBody
    
    $completeResponse | ConvertTo-Json -Depth 10
    
    Write-Host "`nDocument signed successfully!" -ForegroundColor Green
}
else {
    Write-Host "`nCould not retrieve signing token. Check recipient status." -ForegroundColor Red
}

# ============================================
# Step 13: Check Envelope Status
# ============================================
Write-Host "`nStep 13: Check Envelope Status" -ForegroundColor Green
Write-Host "GET $BaseUrl/envelopes/$EnvelopeId"

$envelopeStatus = Invoke-RestMethod -Uri "$BaseUrl/envelopes/$EnvelopeId" `
    -Method Get `
    -Headers @{ Authorization = "Bearer $AccessToken" }

$envelopeStatus | ConvertTo-Json -Depth 10

$Status = $envelopeStatus.status
Write-Host "`nCurrent Status: $Status`n" -ForegroundColor Yellow

# ============================================
# Summary
# ============================================
Write-Host "========================================" -ForegroundColor Blue
Write-Host "Summary" -ForegroundColor Blue
Write-Host "========================================" -ForegroundColor Blue
Write-Host "User ID:         $UserId"
Write-Host "Tenant ID:       $TenantId"
Write-Host "Document ID:     $DocumentAssetId"
Write-Host "Template ID:     $TemplateId"
Write-Host "Envelope ID:     $EnvelopeId"
Write-Host "Recipient ID:    $RecipientId"
Write-Host "Status:          $Status"
Write-Host "========================================`n" -ForegroundColor Blue

Write-Host "Complete workflow executed successfully!" -ForegroundColor Green
Write-Host "`nNext steps:" -ForegroundColor Yellow
Write-Host "  1. Open Swagger UI: http://localhost:3001/docs"
Write-Host "  2. Use Envelope ID to download signed PDF"
Write-Host "  3. Check envelope timeline for audit trail"
Write-Host "  4. View recipient completion status`n"

# Save IDs to a file
@"
# AuthentiSign API Test Session
# Generated: $(Get-Date)

ACCESS_TOKEN=$AccessToken
REFRESH_TOKEN=$RefreshToken
USER_ID=$UserId
TENANT_ID=$TenantId
DOCUMENT_ASSET_ID=$DocumentAssetId
TEMPLATE_ID=$TemplateId
ENVELOPE_ID=$EnvelopeId
RECIPIENT_ID=$RecipientId
SIGNING_TOKEN=$SigningToken

# PowerShell Quick Commands:
# Get envelope: Invoke-RestMethod -Uri "$BaseUrl/envelopes/$EnvelopeId" -Headers @{ Authorization = "Bearer $AccessToken" }
# Download PDF: Invoke-RestMethod -Uri "$BaseUrl/envelopes/$EnvelopeId/download" -Headers @{ Authorization = "Bearer $AccessToken" } -OutFile signed.pdf
# View timeline: Invoke-RestMethod -Uri "$BaseUrl/envelopes/$EnvelopeId/timeline" -Headers @{ Authorization = "Bearer $AccessToken" }
"@ | Out-File -FilePath "api_test_ids.txt" -Encoding UTF8

Write-Host "IDs saved to: api_test_ids.txt" -ForegroundColor Green
