import api from '@/lib/axios';
import {
  OrganizationAuditLogDto,
  OrganizationAuditQueryFilter,
  OrganizationCommissionDto,
  OrganizationFinancialSummaryDto,
  OrganizationTransactionDto,
  OrganizationTransactionQueryFilter,
  PagedResponse,
  UpsertOrganizationCommissionDto,
} from '@/types/multi-tenancy';
import { buildQuery } from './subscription.service';

// ===================== تراکنش‌ها و خلاصه مالی =====================

export const financeService = {
  getSummary: async (organizationId: number) => {
    const response = await api.get<OrganizationFinancialSummaryDto>(
      `/admin/organizations/${organizationId}/finance/summary`
    );
    return response.data;
  },
  getTransactions: async (organizationId: number, filter: OrganizationTransactionQueryFilter = {}) => {
    const response = await api.get<PagedResponse<OrganizationTransactionDto>>(
      `/admin/organizations/${organizationId}/finance/transactions${buildQuery({ ...filter })}`
    );
    return response.data;
  },
  getAllTransactions: async (filter: OrganizationTransactionQueryFilter = {}) => {
    const response = await api.get<PagedResponse<OrganizationTransactionDto>>(
      `/admin/finance/transactions${buildQuery({ ...filter })}`
    );
    return response.data;
  },
  getAllSummaries: async () => {
    const response = await api.get<OrganizationFinancialSummaryDto[]>('/admin/finance/summaries');
    return response.data;
  },
};

// ===================== کمیسیون‌ها =====================

export const commissionService = {
  getCommissions: async (organizationId: number) => {
    const response = await api.get<OrganizationCommissionDto[]>(
      `/admin/organizations/${organizationId}/finance/commissions`
    );
    return response.data;
  },
  createCommission: async (organizationId: number, dto: UpsertOrganizationCommissionDto) => {
    const response = await api.post<OrganizationCommissionDto>(
      `/admin/organizations/${organizationId}/finance/commissions`,
      dto
    );
    return response.data;
  },
  updateCommission: async (organizationId: number, commissionId: number, dto: UpsertOrganizationCommissionDto) => {
    const response = await api.put<OrganizationCommissionDto>(
      `/admin/organizations/${organizationId}/finance/commissions/${commissionId}`,
      dto
    );
    return response.data;
  },
  settleCommission: async (organizationId: number, commissionId: number, amount: number) => {
    const response = await api.post<OrganizationCommissionDto>(
      `/admin/organizations/${organizationId}/finance/commissions/${commissionId}/settle`,
      { amount }
    );
    return response.data;
  },
};

// ===================== Audit =====================

export const auditService = {
  getOrganizationAudit: async (organizationId: number, filter: OrganizationAuditQueryFilter = {}) => {
    const response = await api.get<PagedResponse<OrganizationAuditLogDto>>(
      `/admin/organizations/${organizationId}/audit${buildQuery({ ...filter })}`
    );
    return response.data;
  },
  getAllAudit: async (filter: OrganizationAuditQueryFilter & { organizationId?: number } = {}) => {
    const response = await api.get<PagedResponse<OrganizationAuditLogDto>>(
      `/admin/audit${buildQuery({ ...filter })}`
    );
    return response.data;
  },
};
