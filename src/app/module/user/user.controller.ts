import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/catchAsync";
import { sendResponse } from "../../shared/sendResponse";
import { UserService } from "./user.service";
import { UserValidation } from "./user.validation";
import { paginationFields } from "../../utils/pagination";
import pick from "../../utils/pick";

const getUsers = catchAsync(async (req: Request, res: Response) => {
  const query = UserValidation.listQuery.parse(req.query);
  const filters = pick(query, ["search", "role", "status"]);
  const options = pick(query, paginationFields);

  const { users, meta } = await UserService.getUsers(filters, options);

  sendResponse(res, {
    httpStatusCode: status.OK,
    success: true,
    message: "Users fetched successfully",
    data: users,
    meta,
  });
});

const updateUser = catchAsync(async (req: Request, res: Response) => {
  const user = await UserService.updateUser(
    req.user!.userId,
    String(req.params.id),
    req.body,
  );

  sendResponse(res, {
    httpStatusCode: status.OK,
    success: true,
    message: "User updated successfully",
    data: user,
  });
});

export const UserController = { getUsers, updateUser };