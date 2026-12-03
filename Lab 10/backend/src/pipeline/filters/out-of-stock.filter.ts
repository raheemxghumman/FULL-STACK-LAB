import { ArgumentsHost, Catch, ConflictException, ExceptionFilter } from "@nestjs/common";
import type { Response } from "express";
import { httpErrorPayload, sendError } from "./error-response.js";

/**
 * A domain exception: the shop cannot give the customer what they asked for because of the stock.
 * It is still a 409 Conflict (it extends ConflictException), so without a special filter it would
 * look like any other conflict.
 */
export class OutOfStockException extends ConflictException {
  constructor(error: string, readonly details?: { productId: string; name: string; requested: number; available: number }[]) {
    super(details ? { error, details } : error);
  }
}

/**
 * EXCEPTION FILTER 3 · controller-scoped (@UseFilters on CartsController and OrdersController).
 *
 * Catches only OutOfStockException and adds what the store's pages need to help the customer:
 * a machine-readable code and a hint. Filters bound to a controller are asked before the global
 * ones, so for these two controllers this filter wins over HttpExceptionFilter.
 */
@Catch(OutOfStockException)
export class OutOfStockFilter implements ExceptionFilter {
  catch(exception: OutOfStockException, host: ArgumentsHost) {
    const { status, payload } = httpErrorPayload(exception);
    sendError(host.switchToHttp().getResponse<Response>(), status, {
      ...payload,
      code: "OUT_OF_STOCK",
      hint: "Lower the quantity or remove the item. The stock shown on the product page is always current."
    }, "OutOfStockFilter");
  }
}
