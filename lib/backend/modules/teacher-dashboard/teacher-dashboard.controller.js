import TeacherDashboardService from './teacher-dashboard.service.js';
import responseHandler from '../../utils/responseHandler.js';
import logger from '../../utils/logger.js';

class TeacherDashboardController {
  /**
   * GET /api/teacher-dashboard/me
   * Summary for the logged-in staff user (teacher record + sections + today).
   */
  async getMyHome(req, res) {
    try {
      const { tenantId, id: userId } = req.user || {};
      if (!tenantId || !userId) {
        return responseHandler(res, 'fail', null, 'Authentication required.');
      }

      const data = await TeacherDashboardService.getMyHome(tenantId, userId);
      return responseHandler(
        res,
        'success',
        data,
        'Teacher home loaded.',
      );
    } catch (error) {
      logger.error('Error loading teacher dashboard home:', error);
      return responseHandler(
        res,
        'fail',
        null,
        error?.message || 'Failed to load teacher home.',
      );
    }
  }
}

export default new TeacherDashboardController();
