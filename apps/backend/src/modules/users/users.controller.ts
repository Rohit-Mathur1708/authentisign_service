import { Controller, Get, Post, Patch, Delete, Body, Param, Query } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiBody,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ChangeRoleDto } from './dto/change-role.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentTenantId, CurrentUser, RequirePermissions } from '../../common/decorators';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermissions('users.read')
  @ApiOperation({ summary: 'List all users in the tenant' })
  @ApiResponse({ status: 200, description: 'Paginated list of users' })
  findAll(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.usersService.findAll(tenantId, query);
  }

  @Get(':id')
  @RequirePermissions('users.read')
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiParam({ name: 'id', description: 'User UUID', type: String })
  @ApiResponse({ status: 200, description: 'User found' })
  @ApiResponse({ status: 404, description: 'User not found' })
  findById(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.usersService.findById(tenantId, id);
  }

  @Post()
  @RequirePermissions('users.create')
  @ApiOperation({ summary: 'Create a new user' })
  @ApiResponse({ status: 201, description: 'User created successfully' })
  @ApiResponse({ status: 409, description: 'Email already in use' })
  create(@CurrentTenantId() tenantId: string, @Body() dto: CreateUserDto) {
    return this.usersService.create(tenantId, dto);
  }

  @Patch(':id')
  @RequirePermissions('users.update')
  @ApiOperation({ summary: 'Update a user' })
  @ApiParam({ name: 'id', description: 'User UUID', type: String })
  @ApiResponse({ status: 200, description: 'User updated' })
  @ApiResponse({ status: 404, description: 'User not found' })
  update(@CurrentTenantId() tenantId: string, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.usersService.update(tenantId, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('users.delete')
  @ApiOperation({ summary: 'Remove a user from the tenant' })
  @ApiParam({ name: 'id', description: 'User UUID', type: String })
  @ApiResponse({ status: 200, description: 'User removed' })
  @ApiResponse({ status: 400, description: 'Cannot remove yourself' })
  @ApiResponse({ status: 404, description: 'User not found' })
  remove(@CurrentTenantId() tenantId: string, @CurrentUser() user: any, @Param('id') id: string) {
    return this.usersService.remove(tenantId, id, user.id);
  }

  @Post('invite')
  @RequirePermissions('users.invite')
  @ApiOperation({
    summary: 'Invite a user to the tenant',
    description:
      'Sends an invitation email to the user. They must use the `/auth/accept-invite` endpoint to set their password.',
  })
  @ApiResponse({ status: 201, description: 'Invitation sent successfully' })
  @ApiResponse({ status: 409, description: 'Email already registered in this tenant' })
  invite(@CurrentTenantId() tenantId: string, @Body() dto: CreateUserDto) {
    return this.usersService.inviteUser(tenantId, dto);
  }

  @Patch(':id/role')
  @RequirePermissions('users.update')
  @ApiOperation({ summary: "Change a user's role within the tenant" })
  @ApiParam({ name: 'id', description: 'User UUID', type: String })
  @ApiResponse({ status: 200, description: 'Role updated' })
  @ApiResponse({ status: 404, description: 'User or role not found' })
  changeRole(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: ChangeRoleDto,
  ) {
    return this.usersService.changeRole(tenantId, id, dto.roleId, user.id);
  }

  @Get('domain-restrictions')
  @RequirePermissions('tenant.read')
  @ApiOperation({
    summary: 'Get allowed email domains for invites',
    description:
      'Returns the list of allowed email domains. If empty, any email domain is allowed.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of allowed domains',
    schema: { example: { domains: ['acme.com', 'acme.org'] } },
  })
  getAllowedDomains(@CurrentTenantId() tenantId: string) {
    return this.usersService.getAllowedDomains(tenantId);
  }

  @Patch('domain-restrictions')
  @RequirePermissions('tenant.update')
  @ApiOperation({
    summary: 'Set allowed email domains for invites',
    description:
      'Restricts user invitations to specific email domains. Pass an empty array to allow all domains.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['domains'],
      properties: {
        domains: {
          type: 'array',
          items: { type: 'string' },
          example: ['acme.com', 'acme.org'],
          description: 'Allowed email domains. Empty array permits all domains.',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Domain restrictions updated' })
  setAllowedDomains(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @Body() body: { domains: string[] },
  ) {
    return this.usersService.setAllowedDomains(tenantId, body.domains, user.id);
  }
}
