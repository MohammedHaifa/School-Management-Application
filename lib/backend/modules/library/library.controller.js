import libraryService from "./library.service.js";
import { importAccessionRows } from "./library-import.js";
import responseHandler from "../../utils/responseHandler.js";
import logger from "../../utils/logger.js";

class LibraryController {
  static async getSettings(req, res) {
    try {
      const settings = await libraryService.getSettings(req.tenantId);
      return responseHandler(res, "success", settings, "Library settings retrieved successfully.");
    } catch (error) {
      logger.error(`Error retrieving library settings: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async updateSettings(req, res) {
    try {
      const settings = await libraryService.updateSettings(req.body, req.tenantId);
      logger.info("Library settings updated");
      return responseHandler(res, "success", settings, "Library settings updated successfully.");
    } catch (error) {
      logger.error(`Error updating library settings: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async getCategories(req, res) {
    try {
      const rows = await libraryService.getCategories(req.tenantId);
      return responseHandler(res, "success", rows, "Categories retrieved successfully.");
    } catch (error) {
      logger.error(`Error retrieving library categories: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async createCategory(req, res) {
    try {
      const row = await libraryService.createCategory(req.body, req.tenantId);
      logger.info(`Library category created: ${row.name}`);
      return responseHandler(res, "success", row, "Category created successfully.");
    } catch (error) {
      logger.error(`Error creating library category: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async updateCategory(req, res) {
    try {
      const row = await libraryService.updateCategory(req.params.id, req.body, req.tenantId);
      logger.info(`Library category updated: ${row.name}`);
      return responseHandler(res, "success", row, "Category updated successfully.");
    } catch (error) {
      logger.error(`Error updating library category: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async deleteCategory(req, res) {
    try {
      await libraryService.deleteCategory(req.params.id, req.tenantId);
      logger.info(`Library category deleted: ${req.params.id}`);
      return responseHandler(res, "success", null, "Category deleted successfully.");
    } catch (error) {
      logger.error(`Error deleting library category: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async getTitles(req, res) {
    try {
      const rows = await libraryService.getTitles(req.tenantId, req.query || {});
      return responseHandler(res, "success", rows, "Titles retrieved successfully.");
    } catch (error) {
      logger.error(`Error retrieving library titles: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async getTitleById(req, res) {
    try {
      const row = await libraryService.getTitleById(req.params.id, req.tenantId);
      return responseHandler(res, "success", row, "Title retrieved successfully.");
    } catch (error) {
      logger.error(`Error retrieving library title: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async createTitle(req, res) {
    try {
      const row = await libraryService.createTitle(req.body, req.tenantId);
      logger.info(`Library title created: ${row.title}`);
      return responseHandler(res, "success", row, "Title created successfully.");
    } catch (error) {
      logger.error(`Error creating library title: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async updateTitle(req, res) {
    try {
      const row = await libraryService.updateTitle(req.params.id, req.body, req.tenantId);
      logger.info(`Library title updated: ${row.title}`);
      return responseHandler(res, "success", row, "Title updated successfully.");
    } catch (error) {
      logger.error(`Error updating library title: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async deleteTitle(req, res) {
    try {
      await libraryService.deleteTitle(req.params.id, req.tenantId);
      logger.info(`Library title deleted: ${req.params.id}`);
      return responseHandler(res, "success", null, "Title deleted successfully.");
    } catch (error) {
      logger.error(`Error deleting library title: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async getTitleCopies(req, res) {
    try {
      const rows = await libraryService.getCopiesForTitle(req.params.id, req.tenantId);
      return responseHandler(res, "success", rows, "Copies retrieved successfully.");
    } catch (error) {
      logger.error(`Error retrieving library copies: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async getCopies(req, res) {
    try {
      const rows = await libraryService.getCopies(req.tenantId, req.query || {});
      return responseHandler(res, "success", rows, "Copies retrieved successfully.");
    } catch (error) {
      logger.error(`Error retrieving library copies: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async getCopyById(req, res) {
    try {
      const row = await libraryService.getCopyById(req.params.id, req.tenantId);
      return responseHandler(res, "success", row, "Copy retrieved successfully.");
    } catch (error) {
      logger.error(`Error retrieving library copy: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async createCopy(req, res) {
    try {
      const row = await libraryService.createCopy(req.body, req.tenantId);
      logger.info(`Library copy accessioned: ${row.accessionNumber}`);
      return responseHandler(res, "success", row, "Copy created successfully.");
    } catch (error) {
      logger.error(`Error accessioning library copy: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async updateCopy(req, res) {
    try {
      const row = await libraryService.updateCopy(req.params.id, req.body, req.tenantId);
      logger.info(`Library copy updated: ${row.accessionNumber}`);
      return responseHandler(res, "success", row, "Copy updated successfully.");
    } catch (error) {
      logger.error(`Error updating library copy: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async deleteCopy(req, res) {
    try {
      await libraryService.deleteCopy(req.params.id, req.tenantId);
      logger.info(`Library copy deleted: ${req.params.id}`);
      return responseHandler(res, "success", null, "Copy deleted successfully.");
    } catch (error) {
      logger.error(`Error deleting library copy: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async issueCopy(req, res) {
    try {
      const row = await libraryService.issueCopy(req.body, req.tenantId);
      logger.info(`Library issue created: ${row.id}`);
      return responseHandler(res, "success", row, "Book issued successfully.");
    } catch (error) {
      logger.error(`Error issuing library copy: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async getIssues(req, res) {
    try {
      const rows = await libraryService.getIssues(req.tenantId, req.query || {});
      return responseHandler(res, "success", rows, "Issues retrieved successfully.");
    } catch (error) {
      logger.error(`Error retrieving library issues: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async getIssueById(req, res) {
    try {
      const row = await libraryService.getIssueById(req.params.id, req.tenantId);
      return responseHandler(res, "success", row, "Issue retrieved successfully.");
    } catch (error) {
      logger.error(`Error retrieving library issue: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async returnCopy(req, res) {
    try {
      const row = await libraryService.returnCopy(req.params.id, req.tenantId);
      logger.info(`Library copy returned: ${row.id}`);
      return responseHandler(res, "success", row, "Book returned successfully.");
    } catch (error) {
      logger.error(`Error returning library copy: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async renewCopy(req, res) {
    try {
      const row = await libraryService.renewCopy(req.params.id, req.tenantId);
      logger.info(`Library issue renewed: ${row.id}`);
      return responseHandler(res, "success", row, "Book renewed successfully.");
    } catch (error) {
      logger.error(`Error renewing library copy: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async markLost(req, res) {
    try {
      const row = await libraryService.markLost(req.params.id, req.tenantId);
      logger.info(`Library copy marked lost: ${row.id}`);
      return responseHandler(res, "success", row, "Copy marked lost.");
    } catch (error) {
      logger.error(`Error marking library copy lost: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async getStudentBorrower(req, res) {
    try {
      const row = await libraryService.getStudentBorrower(req.params.studentId, req.tenantId);
      return responseHandler(res, "success", row, "Borrower retrieved successfully.");
    } catch (error) {
      logger.error(`Error retrieving student borrower: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async getStaffBorrower(req, res) {
    try {
      const row = await libraryService.getStaffBorrower(req.params.teacherId, req.tenantId);
      return responseHandler(res, "success", row, "Borrower retrieved successfully.");
    } catch (error) {
      logger.error(`Error retrieving staff borrower: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async reportAccession(req, res) {
    try {
      const rows = await libraryService.reportAccession(req.tenantId);
      return responseHandler(res, "success", rows, "Accession report retrieved.");
    } catch (error) {
      logger.error(`Error retrieving accession report: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async reportIssued(req, res) {
    try {
      const rows = await libraryService.reportIssued(req.tenantId);
      return responseHandler(res, "success", rows, "Issued report retrieved.");
    } catch (error) {
      logger.error(`Error retrieving issued report: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async reportOverdue(req, res) {
    try {
      const rows = await libraryService.reportOverdue(req.tenantId, req.query?.asOf);
      return responseHandler(res, "success", rows, "Overdue report retrieved.");
    } catch (error) {
      logger.error(`Error retrieving overdue report: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }

  static async importAccessions(req, res) {
    try {
      const preview = req.query?.preview === "true" || req.body?.preview === true;
      const result = await importAccessionRows(req.body?.rows || [], req.tenantId, { preview });
      return responseHandler(
        res,
        result.ok ? "success" : "fail",
        result,
        preview ? "Import preview complete." : result.ok ? "Accessions imported." : "Import has errors.",
      );
    } catch (error) {
      logger.error(`Error importing library accessions: ${error.message}`);
      return responseHandler(res, "fail", null, error.message);
    }
  }
}

export default LibraryController;
