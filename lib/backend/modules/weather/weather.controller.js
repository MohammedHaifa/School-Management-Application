import WeatherService from './weather.service.js';
import responseHandler from '../../utils/responseHandler.js';
import logger from '../../utils/logger.js';

class WeatherController {
  /**
   * GET /api/weather
   * Campus forecast for the signed-in tenant. Never required by the dashboard.
   */
  async getCampusWeather(req, res) {
    try {
      const { tenantId } = req.user || {};
      if (!tenantId) {
        return responseHandler(res, 'fail', null, 'Authentication required.');
      }

      const data = await WeatherService.getCampusWeather(tenantId);
      return responseHandler(res, 'success', data, 'Campus weather loaded.');
    } catch (error) {
      logger.error('Error loading campus weather:', error);
      return responseHandler(
        res,
        'success',
        {
          available: false,
          reason: 'upstream',
          locationLabel: null,
          temperatureC: null,
          condition: 'clear',
          conditionLabel: 'Sunny',
          humidity: null,
          aqi: null,
          headline: '',
          detail: '',
          days: [],
        },
        'Campus weather unavailable.',
      );
    }
  }
}

export default new WeatherController();
