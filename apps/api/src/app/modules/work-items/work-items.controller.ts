import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
   Req,
  ForbiddenException,
} from '@nestjs/common';

import { CreateWorkItemDto } from './dto/create-work-item.dto';
import { UpdateWorkItemDto } from './dto/update-work-item.dto';
import { AssignWorkItemDto } from './dto/assign-work-item.dto';
import { DeleteWorkItemDto } from './dto/delete-work-item.dto';
import { WorkItemsService } from './work-items.service';
import { PublishEpicDto } from './dto/publish-work-items.dto';
import { WorkItemFiltersDto } from './dto/work-item-filters.dto'; 

import { AzureDevOpsMcpAdapter } from '../azure-devops-mcp-adapter/azure-devops-mcp-adapter.service';
import { AzureDevOpsMcpService } from '../azure-devops-mcp/azure-devops-mcp.service';
import { BulkDeleteWorkItemsDto } from './dto/bulk-delete-work-items.dto';
import { UseGuards } from '@nestjs/common';
import { ProviderGuard } from '../auth/guards/provider.guard';
 
import type { Request } from 'express';
interface AuthenticatedRequest extends Request {
  user: {
    id: number;
    role: string;
    providers: string[];
  };
}

@Controller('work-items')
@UseGuards(ProviderGuard) 
export class WorkItemsController {
  constructor(
    private readonly workItemsService: WorkItemsService,
    private readonly azureMcpService: AzureDevOpsMcpService,
    private readonly azureMcpAdapter: AzureDevOpsMcpAdapter,
  ) {}

  @Get()
  findAll(
    @Query() filters: WorkItemFiltersDto,
    @Req() request: AuthenticatedRequest,
  ) {
    const user = request.user;

    const provider = filters.provider ??
      (user.role?.toLowerCase() === 'admin'
        ? undefined
        : user.providers?.[0]);

    if (!provider || !user.providers?.includes(provider)) {
      throw new ForbiddenException(
        'You do not have permission to access this provider.',
      );
    }

    const { provider: _provider, ...workItemFilters } = filters;

    if (provider === 'jira') {
      return this.workItemsService.findJiraWorkItems(workItemFilters);
    }

    if (provider === 'azure-devops') {
      return this.workItemsService.findAll(workItemFilters);
    }

    throw new ForbiddenException('Unsupported provider.');
}

  @Post()
  create(@Body() dto: CreateWorkItemDto) {
    return this.workItemsService.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateWorkItemDto,
    @Req() request: AuthenticatedRequest,
    @Query('provider') requestedProvider?: string,
  ) {
    const user = request.user;

    const provider =
      requestedProvider ??
      (user.role?.toLowerCase() === 'admin'
        ? undefined
        : user.providers?.[0]);

    if (!provider || !user.providers?.includes(provider)) {
      throw new ForbiddenException(
        'You do not have permission to access this provider.',
      );
    }

    if (provider === 'jira') {
      return this.workItemsService.updateJiraWorkItem(id, dto);
    }

    if (provider === 'azure-devops') {
      return this.workItemsService.update(id, dto);
    }

    throw new ForbiddenException('Unsupported provider.');
  }

  @Patch(':id/assignment')
  assign(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignWorkItemDto,
  ) {
    return this.workItemsService.assign(id, dto.assignedTo);
  }
  @Delete('bulk')
  bulkDelete(@Body() dto: BulkDeleteWorkItemsDto) {
    return this.workItemsService.bulkDelete(dto);
  }
  @Delete(':id')
  delete(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DeleteWorkItemDto,
  ) {
    return this.workItemsService.delete(id, dto);
  }

  @Post('publish')
  publish(@Body() dto: PublishEpicDto) {
    return this.workItemsService.publish(dto);
  }

@Get('summary')
getSummary(
  @Query('provider') provider: string,
  @Req() request: AuthenticatedRequest,
) {
  const user = request.user;

  const selectedProvider =
    provider ??
    (user.role?.toLowerCase() === 'admin'
      ? undefined
      : user.providers?.[0]);

  if (
    !selectedProvider ||
    !user.providers?.includes(selectedProvider)
  ) {
    throw new ForbiddenException(
      'You do not have permission to access this provider.',
    );
  }

  if (selectedProvider === 'jira') {
    return this.workItemsService.getJiraSummary();
  }

  return this.workItemsService.getSummary();
}

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.workItemsService.findOne(Number(id));
  }
   

  @Get('mcp/health')
  async testMcpConnection() {
    return this.azureMcpService.testConnection();
  }
  @Get('mcp/test/tag')
  testFindWorkItemIdsByTag(
    @Query('tag') tag: string,
    @Query('type') type = 'Epic',
  ) {
    return this.azureMcpAdapter.findWorkItemIdsByTag(tag, type);
  }

  @Get('mcp/test/title')
  testFindWorkItemsByTitle(@Query('title') title: string) {
    return this.azureMcpAdapter.findWorkItemsByTitle(title);
  }

  @Get('mcp/test/users')
  testSearchUsers(@Query('q') query: string) {
    return this.azureMcpAdapter.searchUsers(query);
  }
  
}
