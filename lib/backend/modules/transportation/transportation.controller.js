import TransportationService from "./transportation.service.js";
import * as TransportTrips from "./transport-trips.service.js";
import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";
import { tableColumns } from "../../utils/columns.js";
import { ScopeResolver } from "../../rbac/scope-resolver.js";

async function allowedVehicleIds(req) {
  return ScopeResolver.getAllowedTransport(req);
}

function vehicleAllowed(allowed, vehicleId) {
  if (!allowed) return true;
  return Boolean(vehicleId && allowed.has(vehicleId));
}

function tripError(res, error) {
  if (error instanceof TransportTrips.TripHttpError || error.statusCode) {
    return res.status(error.statusCode || 400).json({
      status: "error",
      data: null,
      message: error.message,
      code: error.code || "TRIP_ERROR",
    });
  }
  return responseHandler(res, "error", null, error.message);
}

async function assertVehicleInScope(req, vehicleId) {
  const allowed = await allowedVehicleIds(req);
  if (!vehicleAllowed(allowed, vehicleId)) {
    const err = new Error("Vehicle not found.");
    err.statusCode = 404;
    err.code = "NOT_FOUND";
    throw err;
  }
}

class TransportationController {
  // ─── Vehicle Categories ────────────────────────────────────────────────────

  async createVehicleCategory(req, res) {
    try {
      const { tenantId } = req.user;
      const category = await TransportationService.createVehicleCategory(req.body, tenantId);
      return responseHandler(res, "success", category, "Vehicle category created successfully.");
    } catch (error) {
      logger.error("Error creating vehicle category:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getVehicleCategoryById(req, res) {
    try {
      const { tenantId } = req.user;
      const category = await TransportationService.getVehicleCategoryById(req.params.id, tenantId);
      if (!category) {
        return responseHandler(res, "error", null, "Vehicle category not found.");
      }
      return responseHandler(res, "success", category, "Vehicle category retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving vehicle category:", error);
      return responseHandler(res, "error", null, "Failed to retrieve vehicle category.");
    }
  }

  async getAllVehicleCategories(req, res) {
    try {
      const { tenantId } = req.user;
      const filters = req.query || {};
      const categories = await TransportationService.getAllVehicleCategories(tenantId, filters);
      const result = {
        columns: tableColumns.vehicleCategories || [],
        rows: categories,
      };
      return responseHandler(res, "success", result, "Vehicle categories retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving vehicle categories:", error);
      return responseHandler(res, "error", null, "Failed to retrieve vehicle categories.");
    }
  }

  async updateVehicleCategory(req, res) {
    try {
      const { tenantId } = req.user;
      const category = await TransportationService.updateVehicleCategory(req.params.id, req.body, tenantId);
      return responseHandler(res, "success", category, "Vehicle category updated successfully.");
    } catch (error) {
      logger.error("Error updating vehicle category:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async deleteVehicleCategory(req, res) {
    try {
      const { tenantId } = req.user;
      await TransportationService.deleteVehicleCategory(req.params.id, tenantId);
      return responseHandler(res, "success", null, "Vehicle category deleted successfully.");
    } catch (error) {
      logger.error("Error deleting vehicle category:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  // ─── Vehicles ──────────────────────────────────────────────────────────────

  async createVehicle(req, res) {
    try {
      const { tenantId } = req.user;
      const vehicle = await TransportationService.createVehicle(req.body, tenantId);
      return responseHandler(res, "success", vehicle, "Vehicle created successfully.");
    } catch (error) {
      logger.error("Error creating vehicle:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getVehicleById(req, res) {
    try {
      const { tenantId } = req.user;
      const vehicle = await TransportationService.getVehicleById(req.params.id, tenantId);
      if (!vehicle) {
        return responseHandler(res, "error", null, "Vehicle not found.");
      }
      const allowed = await allowedVehicleIds(req);
      if (!vehicleAllowed(allowed, vehicle.id)) {
        return responseHandler(res, "error", null, "Vehicle not found.");
      }
      return responseHandler(res, "success", vehicle, "Vehicle retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving vehicle:", error);
      return responseHandler(res, "error", null, "Failed to retrieve vehicle.");
    }
  }

  async getAllVehicles(req, res) {
    try {
      const { tenantId } = req.user;
      const filters = req.query || {};
      const vehicles = await TransportationService.getAllVehicles(tenantId, filters);
      const allowed = await allowedVehicleIds(req);
      const rows = allowed ? vehicles.filter((row) => allowed.has(row.id)) : vehicles;
      const result = {
        columns: tableColumns.vehicles || [],
        rows,
      };
      return responseHandler(res, "success", result, "Vehicles retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving vehicles:", error);
      return responseHandler(res, "error", null, "Failed to retrieve vehicles.");
    }
  }

  async updateVehicle(req, res) {
    try {
      const { tenantId } = req.user;
      const vehicle = await TransportationService.updateVehicle(req.params.id, req.body, tenantId);
      return responseHandler(res, "success", vehicle, "Vehicle updated successfully.");
    } catch (error) {
      logger.error("Error updating vehicle:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async deleteVehicle(req, res) {
    try {
      const { tenantId } = req.user;
      await TransportationService.deleteVehicle(req.params.id, tenantId);
      return responseHandler(res, "success", null, "Vehicle deleted successfully.");
    } catch (error) {
      logger.error("Error deleting vehicle:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  // ─── Vehicle Driver Assignments ────────────────────────────────────────────

  async createDriverAssignment(req, res) {
    try {
      const { tenantId } = req.user;
      const assignment = await TransportationService.createDriverAssignment(req.body, tenantId);
      return responseHandler(res, "success", assignment, "Driver assignment created successfully.");
    } catch (error) {
      logger.error("Error creating driver assignment:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getDriverAssignmentById(req, res) {
    try {
      const { tenantId } = req.user;
      const assignment = await TransportationService.getDriverAssignmentById(req.params.id, tenantId);
      if (!assignment) {
        return responseHandler(res, "error", null, "Driver assignment not found.");
      }
      const allowed = await allowedVehicleIds(req);
      if (!vehicleAllowed(allowed, assignment.vehicleId)) {
        return responseHandler(res, "error", null, "Driver assignment not found.");
      }
      return responseHandler(res, "success", assignment, "Driver assignment retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving driver assignment:", error);
      return responseHandler(res, "error", null, "Failed to retrieve driver assignment.");
    }
  }

  async getAllDriverAssignments(req, res) {
    try {
      const { tenantId } = req.user;
      const filters = req.query || {};
      const assignments = await TransportationService.getAllDriverAssignments(tenantId, filters);
      const allowed = await allowedVehicleIds(req);
      const rows = allowed ? assignments.filter((row) => allowed.has(row.vehicleId)) : assignments;
      const result = {
        columns: tableColumns.vehicleDriverAssignments || [],
        rows,
      };
      return responseHandler(res, "success", result, "Driver assignments retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving driver assignments:", error);
      return responseHandler(res, "error", null, "Failed to retrieve driver assignments.");
    }
  }

  async updateDriverAssignment(req, res) {
    try {
      const { tenantId } = req.user;
      const assignment = await TransportationService.updateDriverAssignment(req.params.id, req.body, tenantId);
      return responseHandler(res, "success", assignment, "Driver assignment updated successfully.");
    } catch (error) {
      logger.error("Error updating driver assignment:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async deleteDriverAssignment(req, res) {
    try {
      const { tenantId } = req.user;
      await TransportationService.deleteDriverAssignment(req.params.id, tenantId);
      return responseHandler(res, "success", null, "Driver assignment deleted successfully.");
    } catch (error) {
      logger.error("Error deleting driver assignment:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  // ─── Pickup Points ─────────────────────────────────────────────────────────

  async createPickupPoint(req, res) {
    try {
      const { tenantId } = req.user;
      const point = await TransportationService.createPickupPoint(req.body, tenantId);
      return responseHandler(res, "success", point, "Pickup point created successfully.");
    } catch (error) {
      logger.error("Error creating pickup point:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getPickupPointById(req, res) {
    try {
      const { tenantId } = req.user;
      const point = await TransportationService.getPickupPointById(req.params.id, tenantId);
      if (!point) {
        return responseHandler(res, "error", null, "Pickup point not found.");
      }
      return responseHandler(res, "success", point, "Pickup point retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving pickup point:", error);
      return responseHandler(res, "error", null, "Failed to retrieve pickup point.");
    }
  }

  async getAllPickupPoints(req, res) {
    try {
      const { tenantId } = req.user;
      const filters = req.query || {};
      const points = await TransportationService.getAllPickupPoints(tenantId, filters);
      const result = {
        columns: tableColumns.pickupPoints || [],
        rows: points,
      };
      return responseHandler(res, "success", result, "Pickup points retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving pickup points:", error);
      return responseHandler(res, "error", null, "Failed to retrieve pickup points.");
    }
  }

  async updatePickupPoint(req, res) {
    try {
      const { tenantId } = req.user;
      const point = await TransportationService.updatePickupPoint(req.params.id, req.body, tenantId);
      return responseHandler(res, "success", point, "Pickup point updated successfully.");
    } catch (error) {
      logger.error("Error updating pickup point:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async deletePickupPoint(req, res) {
    try {
      const { tenantId } = req.user;
      await TransportationService.deletePickupPoint(req.params.id, tenantId);
      return responseHandler(res, "success", null, "Pickup point deleted successfully.");
    } catch (error) {
      logger.error("Error deleting pickup point:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async createPickupArea(req, res) {
    try {
      const { tenantId } = req.user;
      const area = await TransportationService.createPickupArea(req.body, tenantId);
      return responseHandler(res, "success", area, "Area created successfully.");
    } catch (error) {
      logger.error("Error creating pickup area:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getAllPickupAreas(req, res) {
    try {
      const { tenantId } = req.user;
      const areas = await TransportationService.getAllPickupAreas(tenantId);
      return responseHandler(res, "success", areas, "Areas retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving pickup areas:", error);
      return responseHandler(res, "error", null, "Failed to retrieve areas.");
    }
  }

  async updatePickupArea(req, res) {
    try {
      const { tenantId } = req.user;
      const area = await TransportationService.updatePickupArea(req.params.id, req.body || {}, tenantId);
      return responseHandler(res, "success", area, "Area updated successfully.");
    } catch (error) {
      logger.error("Error updating pickup area:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async deletePickupArea(req, res) {
    try {
      const { tenantId } = req.user;
      await TransportationService.deletePickupArea(req.params.id, tenantId);
      return responseHandler(res, "success", null, "Area deleted successfully.");
    } catch (error) {
      logger.error("Error deleting pickup area:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getTransportFeeChart(req, res) {
    try {
      const { tenantId } = req.user;
      const chart = await TransportationService.getTransportFeeChart(tenantId);
      return responseHandler(res, "success", chart, "Transport fee chart retrieved.");
    } catch (error) {
      logger.error("Error retrieving transport fee chart:", error);
      return responseHandler(res, "error", null, error.message || "Failed to load transport fee chart.");
    }
  }

  async saveTransportFeeChart(req, res) {
    try {
      const { tenantId } = req.user;
      const chart = await TransportationService.saveTransportFeeChart(tenantId, req.body || {});
      return responseHandler(res, "success", chart, "Transport fee chart saved.");
    } catch (error) {
      logger.error("Error saving transport fee chart:", error);
      return responseHandler(res, "error", null, error.message || "Failed to save transport fee chart.");
    }
  }

  async previewTransportFee(req, res) {
    try {
      const { tenantId } = req.user;
      const preview = await TransportationService.previewTransportFee(tenantId, req.query || {});
      return responseHandler(res, "success", preview, "Transport fee preview retrieved.");
    } catch (error) {
      logger.error("Error previewing transport fee:", error);
      return responseHandler(res, "error", null, error.message || "Failed to preview transport fee.");
    }
  }

  async assignPickupPointsToArea(req, res) {
    try {
      const { tenantId } = req.user;
      const points = await TransportationService.assignPickupPointsToArea(
        req.params.id,
        req.body || {},
        tenantId,
      );
      return responseHandler(res, "success", points, "Pickup points added to area.");
    } catch (error) {
      logger.error("Error assigning pickup points to area:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  // ─── Student Transport Assignments ─────────────────────────────────────────

  async createTransportAssignment(req, res) {
    try {
      const { tenantId } = req.user;
      const assignment = await TransportationService.createTransportAssignment(req.body, tenantId);
      return responseHandler(res, "success", assignment, "Transport assignment created successfully.");
    } catch (error) {
      logger.error("Error creating transport assignment:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getTransportAssignmentById(req, res) {
    try {
      const { tenantId } = req.user;
      const assignment = await TransportationService.getTransportAssignmentById(req.params.id, tenantId);
      if (!assignment) {
        return responseHandler(res, "error", null, "Transport assignment not found.");
      }
      const allowed = await allowedVehicleIds(req);
      if (allowed && !vehicleAllowed(allowed, assignment.vehicleId)) {
        return responseHandler(res, "error", null, "Transport assignment not found.");
      }
      return responseHandler(res, "success", assignment, "Transport assignment retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving transport assignment:", error);
      return responseHandler(res, "error", null, "Failed to retrieve transport assignment.");
    }
  }

  async getAllTransportAssignments(req, res) {
    try {
      const { tenantId } = req.user;
      const filters = req.query || {};
      const assignments = await TransportationService.getAllTransportAssignments(tenantId, filters);
      const allowed = await allowedVehicleIds(req);
      const rows = allowed
        ? assignments.filter((row) => !row.vehicleId || vehicleAllowed(allowed, row.vehicleId))
        : assignments;
      const result = {
        columns: tableColumns.studentTransportAssignments || [],
        rows,
      };
      return responseHandler(res, "success", result, "Transport assignments retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving transport assignments:", error);
      return responseHandler(res, "error", null, "Failed to retrieve transport assignments.");
    }
  }

  async updateTransportAssignment(req, res) {
    try {
      const { tenantId } = req.user;
      const assignment = await TransportationService.updateTransportAssignment(req.params.id, req.body, tenantId);
      return responseHandler(res, "success", assignment, "Transport assignment updated successfully.");
    } catch (error) {
      logger.error("Error updating transport assignment:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async deleteTransportAssignment(req, res) {
    try {
      const { tenantId } = req.user;
      await TransportationService.deleteTransportAssignment(req.params.id, tenantId);
      return responseHandler(res, "success", null, "Transport assignment deleted successfully.");
    } catch (error) {
      logger.error("Error deleting transport assignment:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getDrivers(req, res) {
    try {
      const { tenantId } = req.user;
      const drivers = await TransportationService.getDrivers(tenantId);
      return responseHandler(res, "success", drivers, "Drivers retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving drivers:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  // ─── Smart Features ────────────────────────────────────────────────────────

  async autoAssignVehicles(req, res) {
    try {
      const { tenantId } = req.user;
      const result = await TransportationService.autoAssignVehicles(tenantId);
      return responseHandler(res, "success", result, result.message);
    } catch (error) {
      logger.error("Error auto-assigning vehicles:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async findNearestPickupPoint(req, res) {
    try {
      const { tenantId } = req.user;
      const { latitude, longitude } = req.query;
      if (!latitude || !longitude) {
        return responseHandler(res, "error", null, "Latitude and longitude are required.");
      }
      const nearest = await TransportationService.findNearestPickupPoint(
        tenantId,
        parseFloat(latitude),
        parseFloat(longitude)
      );
      if (!nearest) {
        return responseHandler(res, "error", null, "No pickup points found.");
      }
      return responseHandler(res, "success", nearest, "Nearest pickup point found.");
    } catch (error) {
      logger.error("Error finding nearest pickup point:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async checkVehicleAvailability(req, res) {
    try {
      const { tenantId } = req.user;
      const { vehicleId } = req.params;
      const allowed = await allowedVehicleIds(req);
      if (!vehicleAllowed(allowed, vehicleId)) {
        return responseHandler(res, "error", null, "Vehicle not found.");
      }
      const availability = await TransportationService.checkVehicleAvailability(tenantId, vehicleId);
      return responseHandler(res, "success", availability, "Vehicle availability retrieved.");
    } catch (error) {
      logger.error("Error checking vehicle availability:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async reportVehicleDelay(req, res) {
    try {
      const { tenantId } = req.user;
      const vehicleId = req.params.id;
      const allowed = await allowedVehicleIds(req);
      if (!vehicleAllowed(allowed, vehicleId)) {
        return responseHandler(res, "error", null, "Vehicle not found.");
      }
      const result = await TransportationService.reportVehicleDelay(tenantId, vehicleId, req.body || {});
      return responseHandler(res, "success", result, "Parents on this vehicle have been notified.");
    } catch (error) {
      logger.error("Error reporting vehicle delay:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getMyRoster(req, res) {
    try {
      const { tenantId } = req.user;
      const allowed = await allowedVehicleIds(req);
      const vehicleIds = allowed ? [...allowed] : null;
      if (vehicleIds && vehicleIds.length === 0) {
        return responseHandler(res, "success", [], "Roster retrieved successfully.");
      }
      const roster = await TransportationService.getMyRoster(
        tenantId,
        vehicleIds ||
          (await TransportationService.getAllVehicles(tenantId)).map((row) => row.id),
      );
      return responseHandler(res, "success", roster, "Roster retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving transport roster:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  // ─── Routes ────────────────────────────────────────────────────────────────

  async getAllRoutes(req, res) {
    try {
      const { tenantId } = req.user;
      const routes = await TransportationService.getAllRoutes(tenantId, req.query || {});
      const result = {
        columns: tableColumns.transportRoutes || [],
        rows: routes,
      };
      return responseHandler(res, "success", result, "Routes retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving transport routes:", error);
      return responseHandler(res, "error", null, "Failed to retrieve routes.");
    }
  }

  async createRoute(req, res) {
    try {
      const { tenantId } = req.user;
      const route = await TransportationService.createRoute(req.body, tenantId);
      return responseHandler(res, "success", route, "Route created successfully.");
    } catch (error) {
      logger.error("Error creating transport route:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async getRouteById(req, res) {
    try {
      const { tenantId } = req.user;
      const route = await TransportationService.getRouteById(req.params.id, tenantId);
      if (!route) {
        return responseHandler(res, "error", null, "Route not found.");
      }
      return responseHandler(res, "success", route, "Route retrieved successfully.");
    } catch (error) {
      logger.error("Error retrieving transport route:", error);
      return responseHandler(res, "error", null, "Failed to retrieve route.");
    }
  }

  async updateRoute(req, res) {
    try {
      const { tenantId } = req.user;
      const route = await TransportationService.updateRoute(req.params.id, req.body, tenantId);
      return responseHandler(res, "success", route, "Route updated successfully.");
    } catch (error) {
      logger.error("Error updating transport route:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async deleteRoute(req, res) {
    try {
      const { tenantId } = req.user;
      await TransportationService.deleteRoute(req.params.id, tenantId);
      return responseHandler(res, "success", null, "Route deleted successfully.");
    } catch (error) {
      logger.error("Error deleting transport route:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async suggestNextStops(req, res) {
    try {
      const { tenantId } = req.user;
      const suggestions = await TransportationService.getRouteSuggestions(req.params.id, tenantId);
      return responseHandler(res, "success", suggestions, "Stop suggestions retrieved.");
    } catch (error) {
      logger.error("Error suggesting transport route stops:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async previewHop(req, res) {
    try {
      const { tenantId } = req.user;
      const preview = await TransportationService.previewHop(req.params.id, req.body || {}, tenantId);
      if (!preview.ok) {
        return responseHandler(
          res,
          "error",
          preview,
          preview.error === "NO_ROUTE"
            ? "No driveable road to this stop."
            : "Could not compute a driving path to this stop.",
        );
      }
      return responseHandler(res, "success", preview, "Hop preview computed.");
    } catch (error) {
      logger.error("Error previewing transport route hop:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async addStop(req, res) {
    try {
      const { tenantId } = req.user;
      const stop = await TransportationService.addStop(req.params.id, req.body || {}, tenantId);
      return responseHandler(res, "success", stop, "Stop added successfully.");
    } catch (error) {
      logger.error("Error adding transport route stop:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async removeStop(req, res) {
    try {
      const { tenantId } = req.user;
      await TransportationService.removeStop(req.params.id, req.params.stopId, tenantId);
      return responseHandler(res, "success", null, "Stop removed successfully.");
    } catch (error) {
      logger.error("Error removing transport route stop:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async attachVehicle(req, res) {
    try {
      const { tenantId } = req.user;
      const row = await TransportationService.attachVehicle(req.params.id, req.body || {}, tenantId);
      return responseHandler(res, "success", row, "Vehicle attached to route.");
    } catch (error) {
      logger.error("Error attaching vehicle to transport route:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async detachVehicle(req, res) {
    try {
      const { tenantId } = req.user;
      await TransportationService.detachVehicle(req.params.id, req.params.vehicleId, tenantId);
      return responseHandler(res, "success", null, "Vehicle detached from route.");
    } catch (error) {
      logger.error("Error detaching vehicle from transport route:", error);
      return responseHandler(res, "error", null, error.message);
    }
  }

  async startTrip(req, res) {
    try {
      const { tenantId, userId, id } = req.user;
      const vehicleId = req.params.id;
      await assertVehicleInScope(req, vehicleId);
      const trip = await TransportTrips.startTrip(tenantId, vehicleId, userId || id, req.body || {});
      return responseHandler(res, "success", trip, "Trip started.");
    } catch (error) {
      logger.error("Error starting transport trip:", error);
      return tripError(res, error);
    }
  }

  async getCurrentTrip(req, res) {
    try {
      const { tenantId } = req.user;
      const vehicleId = req.params.id;
      await assertVehicleInScope(req, vehicleId);
      const trip = await TransportTrips.getCurrentTrip(tenantId, vehicleId);
      return responseHandler(res, "success", trip, "Current trip retrieved.");
    } catch (error) {
      logger.error("Error retrieving current transport trip:", error);
      return tripError(res, error);
    }
  }

  async pingTrip(req, res) {
    try {
      const { tenantId } = req.user;
      const vehicleId = req.params.id;
      await assertVehicleInScope(req, vehicleId);
      const trip = await TransportTrips.pingTrip(tenantId, vehicleId, req.body || {});
      return responseHandler(res, "success", trip, "Location updated.");
    } catch (error) {
      logger.error("Error pinging transport trip:", error);
      return tripError(res, error);
    }
  }

  async endTrip(req, res) {
    try {
      const { tenantId } = req.user;
      const vehicleId = req.params.id;
      await assertVehicleInScope(req, vehicleId);
      const trip = await TransportTrips.endTrip(tenantId, vehicleId);
      return responseHandler(res, "success", trip, "Trip ended.");
    } catch (error) {
      logger.error("Error ending transport trip:", error);
      return tripError(res, error);
    }
  }
}

export default TransportationController;
