# Developer Guide — AuthentiSign

This guide is for developers who need to extend or modify the AuthentiSign platform. It covers common development tasks with step-by-step patterns.

---

## Development Environment

### Starting the Platform

Always start services in this order:

1. PostgreSQL (must be running)
2. Backend (`npm run dev` in `apps/backend/`)
3. Frontend (`npx vite` in `apps/web/`) — optional, proxy forwards `/api` to backend

### Useful Dev Commands

```bash
# Backend
cd apps/backend
npm run dev                    # Watch mode with auto-restart
npx prisma studio              # Visual DB browser at localhost:5555
npx prisma migrate dev         # Apply pending migrations
npx prisma generate            # Regenerate Prisma client after schema changes
npx ts-node prisma/seed.ts     # Re-seed demo data
node scripts/assign-admin-perms.js   # Grant all permissions to admin user

# Frontend
cd apps/web
npx vite                       # Dev server at localhost:5173

# Shared
cd packages/shared
npx tsc                        # Rebuild after changes
npx tsc --watch                # Watch mode

# Tests
cd apps/backend && npx jest --watch
cd apps/web && npx vitest
```

---

## Adding a New API Module

Follow this step-by-step pattern. We'll use `invoices` as an example.

### Step 1 — Create the module directory

```
apps/backend/src/modules/invoices/
├── invoices.module.ts
├── invoices.controller.ts
├── invoices.service.ts
└── dto/
    └── create-invoice.dto.ts
```

### Step 2 — Create the DTO

`dto/create-invoice.dto.ts`:

```typescript
import { IsString, IsOptional, IsNumber, Min } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class CreateInvoiceDto {
  @ApiProperty({ description: "Invoice number" })
  @IsString()
  number: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;
}
```

### Step 3 — Create the Service

`invoices.service.ts`:

```typescript
import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateInvoiceDto } from "./dto/create-invoice.dto";

@Injectable()
export class InvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, userId: string, dto: CreateInvoiceDto) {
    // Always scope queries to tenantId
    return this.prisma.invoice.create({
      data: {
        tenantId,
        createdById: userId,
        number: dto.number,
        amount: dto.amount ?? 0,
      },
    });
  }

  async findAll(tenantId: string, page = 1, limit = 20) {
    const [data, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where: { tenantId },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.invoice.count({ where: { tenantId } }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(tenantId: string, id: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
    });
    if (!invoice) throw new NotFoundException("Invoice not found");
    return invoice;
  }
}
```

### Step 4 — Create the Controller

`invoices.controller.ts`:

```typescript
import { Controller, Get, Post, Body, Param, Query } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { InvoicesService } from "./invoices.service";
import { CreateInvoiceDto } from "./dto/create-invoice.dto";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { CurrentTenantId } from "../../common/decorators/current-tenant.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";

@ApiTags("Invoices")
@ApiBearerAuth()
@Controller("invoices")
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Post()
  @RequirePermissions("invoices.create")
  @ApiOperation({ summary: "Create an invoice" })
  create(
    @Body() dto: CreateInvoiceDto,
    @CurrentUser() user: any,
    @CurrentTenantId() tenantId: string,
  ) {
    return this.invoicesService.create(tenantId, user.id, dto);
  }

  @Get()
  @RequirePermissions("invoices.view")
  @ApiOperation({ summary: "List invoices" })
  findAll(
    @CurrentTenantId() tenantId: string,
    @Query("page") page = 1,
    @Query("limit") limit = 20,
  ) {
    return this.invoicesService.findAll(tenantId, Number(page), Number(limit));
  }

  @Get(":id")
  @RequirePermissions("invoices.view")
  @ApiOperation({ summary: "Get an invoice" })
  findOne(@Param("id") id: string, @CurrentTenantId() tenantId: string) {
    return this.invoicesService.findOne(tenantId, id);
  }
}
```

### Step 5 — Create the Module

`invoices.module.ts`:

```typescript
import { Module } from "@nestjs/common";
import { InvoicesController } from "./invoices.controller";
import { InvoicesService } from "./invoices.service";

@Module({
  controllers: [InvoicesController],
  providers: [InvoicesService],
})
export class InvoicesModule {}
```

### Step 6 — Register in AppModule

`apps/backend/src/app.module.ts`:

```typescript
import { InvoicesModule } from "./modules/invoices/invoices.module";

@Module({
  imports: [
    // ... existing modules
    InvoicesModule,
  ],
})
export class AppModule {}
```

---

## Adding a New Database Table

### Step 1 — Edit the Schema

`apps/backend/prisma/schema.prisma`:

```prisma
model Invoice {
  id          String   @id @default(uuid())
  tenantId    String
  createdById String
  number      String
  amount      Float    @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  tenant      Tenant   @relation(fields: [tenantId], references: [id])
  createdBy   User     @relation(fields: [createdById], references: [id])

  @@index([tenantId])
}
```

Also add the relation to `Tenant` and `User`:

```prisma
model Tenant {
  // ...existing fields
  invoices    Invoice[]
}
model User {
  // ...existing fields
  invoices    Invoice[]
}
```

### Step 2 — Create and Apply Migration

```bash
cd apps/backend
npx prisma migrate dev --name add-invoices-table
```

This will:

1. Generate SQL in `prisma/migrations/{timestamp}_add-invoices-table/migration.sql`
2. Apply it to the database
3. Regenerate `@prisma/client`

### Step 3 — Verify

```bash
npx prisma studio  # Open visual browser to confirm table exists
```

---

## Adding a New Permission Code

Permission codes are strings used in `@RequirePermissions()` and stored in the `Permission` table.

### Step 1 — Add to Seed Script

`apps/backend/prisma/seed.ts` — find the permissions array and add:

```typescript
const permissionCodes = [
  // ...existing
  { code: "invoices.view", description: "View invoices" },
  { code: "invoices.create", description: "Create invoices" },
  { code: "invoices.delete", description: "Delete invoices" },
];
```

### Step 2 — Grant to Admin Role

In the same seed file, ensure your new permissions are granted to the default admin role.

### Step 3 — Apply

```bash
cd apps/backend
npx ts-node prisma/seed.ts
# or
node scripts/assign-admin-perms.js   # Grants all permissions in DB to admin user
```

---

## Adding a New Email Type

### Step 1 — Add a Method to NotificationsService

`apps/backend/src/modules/notifications/notifications.service.ts`:

```typescript
async sendInvoiceReady(
  recipientEmail: string,
  recipientName: string,
  invoiceNumber: string,
  downloadUrl: string,
  tenantId: string,
): Promise<void> {
  const subject = `Invoice ${invoiceNumber} is ready for download`;
  const htmlBody = `
    <h2>Hi ${recipientName},</h2>
    <p>Your invoice <strong>${invoiceNumber}</strong> is ready.</p>
    <p><a href="${downloadUrl}">Download Invoice</a></p>
  `;
  await this.sendEmail(recipientEmail, subject, htmlBody, tenantId, 'invoice_ready');
}
```

### Step 2 — Inject and Call

In your service:

```typescript
constructor(private readonly notifications: NotificationsService) {}

await this.notifications.sendInvoiceReady(email, name, number, url, tenantId);
```

---

## Adding a Frontend Page

### Step 1 — Create the Page Component

`apps/web/src/pages/invoices/InvoiceListPage.tsx`:

```tsx
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";

export default function InvoiceListPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["invoices"],
    queryFn: () => api.get("/invoices").then((r) => r.data),
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900">Invoices</h1>
      {/* render data.data */}
    </div>
  );
}
```

### Step 2 — Add API Functions

`apps/web/src/lib/api.ts` — add to the relevant group:

```typescript
export const invoicesApi = {
  list: (params?: { page?: number; limit?: number }) =>
    api.get("/invoices", { params }).then((r) => r.data),
  create: (data: { number: string; amount?: number }) =>
    api.post("/invoices", data).then((r) => r.data),
};
```

### Step 3 — Register the Route

`apps/web/src/App.tsx`:

```tsx
import InvoiceListPage from "./pages/invoices/InvoiceListPage";

// Inside the protected routes section:
<Route path="/invoices" element={<InvoiceListPage />} />;
```

### Step 4 — Add Sidebar Link

`apps/web/src/layouts/DashboardLayout.tsx` — add to the navigation array:

```tsx
{ name: 'Invoices', href: '/invoices', icon: DocumentTextIcon }
```

---

## Working with Prisma

### Common Patterns

```typescript
// Tenant-scoped list with pagination
const [items, total] = await Promise.all([
  this.prisma.myModel.findMany({
    where: { tenantId },
    skip: (page - 1) * limit,
    take: limit,
    orderBy: { createdAt: 'desc' },
    include: { relatedModel: true },
  }),
  this.prisma.myModel.count({ where: { tenantId } }),
]);

// Tenant-scoped find or throw
const item = await this.prisma.myModel.findFirst({
  where: { id, tenantId },  // Always include tenantId
});
if (!item) throw new NotFoundException('Not found');

// Transaction
const result = await this.prisma.$transaction(async (tx) => {
  const a = await tx.modelA.create({ data: { ... } });
  const b = await tx.modelB.create({ data: { envelopeId: a.id } });
  return { a, b };
});
```

### Regenerate Client After Schema Changes

```bash
cd apps/backend
npx prisma generate
```

---

## Writing Tests

### Backend Unit Tests (Jest)

Pattern used throughout the codebase:

```typescript
// apps/backend/src/modules/invoices/invoices.service.spec.ts
import { Test, TestingModule } from "@nestjs/testing";
import { InvoicesService } from "./invoices.service";
import { PrismaService } from "../../prisma/prisma.service";

describe("InvoicesService", () => {
  let service: InvoicesService;
  let prisma: jest.Mocked<PrismaService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoicesService,
        {
          provide: PrismaService,
          useValue: {
            invoice: {
              create: jest.fn(),
              findMany: jest.fn(),
              count: jest.fn(),
              findFirst: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<InvoicesService>(InvoicesService);
    prisma = module.get(PrismaService);
  });

  it("should create an invoice", async () => {
    const expected = { id: "uuid", number: "INV-001", tenantId: "tenant-uuid" };
    prisma.invoice.create.mockResolvedValue(expected as any);

    const result = await service.create("tenant-uuid", "user-uuid", {
      number: "INV-001",
    });
    expect(result).toEqual(expected);
    expect(prisma.invoice.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        number: "INV-001",
        tenantId: "tenant-uuid",
      }),
    });
  });
});
```

### Frontend Tests (Vitest + React Testing Library)

```typescript
// apps/web/src/pages/invoices/InvoiceListPage.test.tsx
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import InvoiceListPage from './InvoiceListPage';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrapper = ({ children }: any) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

it('renders the invoice list heading', () => {
  render(<InvoiceListPage />, { wrapper });
  expect(screen.getByText('Invoices')).toBeDefined();
});
```

---

## Adding a Webhook Event

### Step 1 — Define the Event Name

Add to `packages/shared/src/index.ts`:

```typescript
export enum WebhookEvent {
  // ...existing
  INVOICE_CREATED = "invoice.created",
}
```

Rebuild shared: `cd packages/shared && npx tsc`

### Step 2 — Fire the Webhook

In your service, inject `WebhooksService`:

```typescript
constructor(private readonly webhooks: WebhooksService) {}

// After your business operation:
await this.webhooks.dispatchEvent(tenantId, 'invoice.created', {
  invoice: { id: invoice.id, number: invoice.number },
});
```

---

## Global Guard Chain

Every request that reaches a controller passes through these guards in order:

```
1. ThrottlerGuard   → Rate limits (60 req/min per IP)
2. JwtAuthGuard     → Validates Bearer token (bypassed if @Public())
3. PermissionsGuard → Checks permissions[] claim vs @RequirePermissions()
```

To make a route public (no JWT required):

```typescript
import { Public } from '../../common/decorators/public.decorator';

@Get('my-public-route')
@Public()
myPublicRoute() { ... }
```

To require a permission:

```typescript
@Post()
@RequirePermissions('invoices.create')
create(...) { ... }
```

---

## Code Style Rules

- **File names:** kebab-case (e.g. `invoice-list.service.ts`)
- **Classes:** PascalCase (`InvoicesService`)
- **Variables/functions:** camelCase (`findAll`, `tenantId`)
- **DTOs:** always use `class-validator` decorators
- **Controllers:** thin — validate input, call service, return result
- **Services:** all business logic here
- **Prisma queries:** always filter by `tenantId` (multi-tenant isolation)
- **Audit events:** create an `AuditEvent` record for any state-changing operation
- **Errors:** use NestJS built-in exceptions (`NotFoundException`, `BadRequestException`, `ForbiddenException`)
