import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/catchAsync";
import { sendResponse } from "../../shared/sendResponse";
import { paginationFields } from "../../utils/pagination";
import pick from "../../utils/pick";
import { BookingService } from "./booking.service";
import { BookingValidation } from "./booking.validation";

// show which hours of a turf are free on a date
const getBookingSlots = catchAsync(async (req: Request, res: Response) => {
  const query = BookingValidation.slots.parse(req.query);

  const slots = await BookingService.getBookingSlots(query.turfId, query.date);

  sendResponse(res, {
    httpStatusCode: status.OK,
    success: true,
    message: "Slots fetched successfully",
    data: slots,
  });
});

// a player books a slot
const createBooking = catchAsync(async (req: Request, res: Response) => {
  const playerId = req.user!.userId;

  const booking = await BookingService.createBooking(playerId, req.body);

  sendResponse(res, {
    httpStatusCode: status.CREATED,
    success: true,
    message: "Slot held. Pay within 35 minutes",
    data: booking,
  });
});

// bookings made by the logged in player
const getMine = catchAsync(async (req: Request, res: Response) => {
  const query = BookingValidation.listQuery.parse(req.query);
  const filters = pick(query, ["search", "status"]);
  const options = pick(query, paginationFields);

  const where = { playerId: req.user!.userId };

  const result = await BookingService.getList(where, filters, options);

  sendResponse(res, {
    httpStatusCode: status.OK,
    success: true,
    message: "Your bookings fetched successfully",
    data: result.bookings,
    meta: result.meta,
  });
});

// bookings on the turfs of the logged in owner
const getForOwner = catchAsync(async (req: Request, res: Response) => {
  const query = BookingValidation.listQuery.parse(req.query);
  const filters = pick(query, ["search", "status"]);
  const options = pick(query, paginationFields);

  const where = { turf: { ownerId: req.user!.userId } };

  const result = await BookingService.getList(where, filters, options);

  sendResponse(res, {
    httpStatusCode: status.OK,
    success: true,
    message: "Turf bookings fetched successfully",
    data: result.bookings,
    meta: result.meta,
  });
});

// every booking, for the admin
const getAllBookings = catchAsync(async (req: Request, res: Response) => {
  const query = BookingValidation.listQuery.parse(req.query);
  const filters = pick(query, ["search", "status"]);
  const options = pick(query, paginationFields);

  const where = {};

  const result = await BookingService.getList(where, filters, options);

  sendResponse(res, {
    httpStatusCode: status.OK,
    success: true,
    message: "All bookings fetched successfully",
    data: result.bookings,
    meta: result.meta,
  });
});

const getById = catchAsync(async (req: Request, res: Response) => {
  const bookingId = String(req.params.id);

  const booking = await BookingService.getById(bookingId, req.user!);

  sendResponse(res, {
    httpStatusCode: status.OK,
    success: true,
    message: "Booking fetched successfully",
    data: booking,
  });
});

const approveBooking = catchAsync(async (req: Request, res: Response) => {
  const bookingId = String(req.params.id);

  const booking = await BookingService.approveBooking(bookingId, req.user!);

  sendResponse(res, {
    httpStatusCode: status.OK,
    success: true,
    message: "Booking approved successfully",
    data: booking,
  });
});

const completeBooking = catchAsync(async (req: Request, res: Response) => {
  const bookingId = String(req.params.id);

  const booking = await BookingService.completeBooking(bookingId, req.user!);

  sendResponse(res, {
    httpStatusCode: status.OK,
    success: true,
    message: "Booking completed successfully",
    data: booking,
  });
});

const cancelBooking = catchAsync(async (req: Request, res: Response) => {
  const bookingId = String(req.params.id);

  const booking = await BookingService.cancelBooking(bookingId, req.user!);

  sendResponse(res, {
    httpStatusCode: status.OK,
    success: true,
    message: "Booking cancelled successfully",
    data: booking,
  });
});

export const BookingController = {
  getBookingSlots,
  createBooking,
  getMine,
  getForOwner,
  getAllBookings,
  getById,
  approveBooking,
  completeBooking,
  cancelBooking,
};