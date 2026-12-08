import PrincipalDashboardService from './principal-dashboard.service.js';
import responseHandler from '../../utils/responseHandler.js';
import logger from '../../utils/logger.js';

class PrincipalDashboardController {
  /**
   * GET /api/principal-dashboard/me
   */
  async getHome(req, res) {
    try {
      const { tenantId, id: userId } = req.user || {};
      if (!tenantId) {
        return responseHandler(res, 'fail', null, 'Authentication required.');
      }

      const data = await PrincipalDashboardService.getHome(tenantId, userId);
      return responseHandler(res, 'success', data, 'Principal home loaded.');
    } catch (error) {
      logger.error('Error loading principal dashboard:', error);
      return responseHandler(
        res,
        'fail',
        null,
        error?.message || 'Failed to load principal home.',
      );
    }
  }
}

export default new PrincipalDashboardController();
