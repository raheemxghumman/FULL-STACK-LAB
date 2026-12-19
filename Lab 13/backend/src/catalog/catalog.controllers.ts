import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UseInterceptors } from "@nestjs/common";
import { ApiBadRequestResponse, ApiNotFoundResponse, ApiOperation, ApiTags, ApiUnprocessableEntityResponse } from "@nestjs/swagger";
import { CacheTtl, ResponseCacheInterceptor } from "../pipeline/interceptors/response-cache.interceptor.js";
import { ParseProductIdPipe } from "../pipeline/pipes/param.pipes.js";
import { TraceHandlers } from "../pipeline/trace-handlers.decorator.js";
import { Auth } from "../auth/auth.decorators.js";
import { CATEGORIES, DELIVERY } from "../database/seed.js";
import { DatabaseService } from "../database/database.service.js";
import { CreateProductDto, ProductQueryDto, UpdateProductDto } from "./product.dto.js";
import { ProductsService } from "./products.service.js";

@ApiTags("Products")
@Controller("api/products")
@TraceHandlers()
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @UseInterceptors(ResponseCacheInterceptor)
  @CacheTtl(30)
  @ApiOperation({ summary: "List products: filter by category, search, price range and stock; sort (cached: X-Cache)" })
  list(@Query() query: ProductQueryDto) {
    return this.products.list(query);
  }

  @Get(":id")
  @UseInterceptors(ResponseCacheInterceptor)
  @ApiOperation({ summary: "One product with its rating (cached: X-Cache)" })
  @ApiBadRequestResponse({ description: "Not a product id (ParseProductIdPipe)" })
  @ApiNotFoundResponse({ description: "No such product" })
  one(@Param("id", ParseProductIdPipe) id: string) {
    return { data: this.products.present(this.products.find(id)) };
  }

  @Post()
  @Auth("admin")
  @ApiOperation({ summary: "Add a product (admin)" })
  @ApiUnprocessableEntityResponse({ description: "Invalid fields, listed in details" })
  create(@Body() dto: CreateProductDto) {
    return this.products.create(dto);
  }

  @Put(":id")
  @Auth("admin")
  @ApiOperation({ summary: "Replace a product (admin)" })
  replace(@Param("id", ParseProductIdPipe) id: string, @Body() dto: CreateProductDto) {
    return this.products.update(id, dto, true);
  }

  @Patch(":id")
  @Auth("admin")
  @ApiOperation({ summary: "Change some fields of a product, e.g. the stock (admin)" })
  patch(@Param("id", ParseProductIdPipe) id: string, @Body() dto: UpdateProductDto) {
    return this.products.update(id, dto, false);
  }

  @Delete(":id")
  @Auth("admin")
  @ApiOperation({ summary: "Remove a product, also from carts (admin). Past orders keep their copy." })
  remove(@Param("id", ParseProductIdPipe) id: string) {
    return this.products.remove(id);
  }
}

@ApiTags("Catalogue")
@Controller("api")
@TraceHandlers()
@UseInterceptors(ResponseCacheInterceptor)   // controller-scoped: both routes are cached
export class CatalogController {
  constructor(private readonly db: DatabaseService) {}

  @Get("categories")
  @ApiOperation({ summary: "Product categories with how many products each has" })
  categories() {
    return {
      data: Object.entries(CATEGORIES).map(([key, label]) => ({ key, label, count: this.db.data.products.filter((p) => p.category === key).length }))
    };
  }

  @Get("delivery-options")
  @ApiOperation({ summary: "Delivery methods, fees and the free-delivery limit" })
  delivery() {
    return { data: DELIVERY };
  }
}
