import { Controller, Get, Post, Patch, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiResponse } from '@nestjs/swagger';
import { RolesService } from './roles.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AssignPermissionsDto } from './dto/assign-permissions.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentTenantId, RequirePermissions } from '../../common/decorators';

@ApiTags('Roles')
@ApiBearerAuth()
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequirePermissions('roles.read')
  @ApiOperation({ summary: 'List all roles in the tenant' })
  findAll(@CurrentTenantId() tenantId: string, @Query() query: PaginationDto) {
    return this.rolesService.findAll(tenantId, query);
  }

  @Get(':id')
  @RequirePermissions('roles.read')
  @ApiOperation({ summary: 'Get role by ID' })
  @ApiParam({ name: 'id', description: 'Role UUID', type: String })
  @ApiResponse({ status: 200, description: 'Role with permissions list' })
  @ApiResponse({ status: 404, description: 'Role not found' })
  findById(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.rolesService.findById(tenantId, id);
  }

  @Post()
  @RequirePermissions('roles.create')
  @ApiOperation({ summary: 'Create a new role' })
  @ApiResponse({ status: 201, description: 'Role created' })
  create(@CurrentTenantId() tenantId: string, @Body() dto: CreateRoleDto) {
    return this.rolesService.create(tenantId, dto);
  }

  @Patch(':id')
  @RequirePermissions('roles.update')
  @ApiOperation({ summary: 'Update a role' })
  update(@CurrentTenantId() tenantId: string, @Param('id') id: string, @Body() dto: UpdateRoleDto) {
    return this.rolesService.update(tenantId, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('roles.delete')
  @ApiOperation({
    summary: 'Delete a role',
    description: 'Cannot delete system roles (Admin, User, Viewer).',
  })
  @ApiParam({ name: 'id', description: 'Role UUID', type: String })
  @ApiResponse({ status: 200, description: 'Role deleted' })
  @ApiResponse({ status: 400, description: 'Cannot delete a system role' })
  delete(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.rolesService.delete(tenantId, id);
  }

  @Post(':id/permissions')
  @RequirePermissions('roles.update')
  @ApiOperation({
    summary: 'Assign permissions to a role',
    description:
      'Replaces the current permission set for the role. Pass an array of permission UUIDs. Use GET /roles/:id to see current permissions.',
  })
  @ApiParam({ name: 'id', description: 'Role UUID', type: String })
  @ApiResponse({ status: 201, description: 'Permissions updated' })
  assignPermissions(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() dto: AssignPermissionsDto,
  ) {
    return this.rolesService.assignPermissions(tenantId, id, dto);
  }
}
