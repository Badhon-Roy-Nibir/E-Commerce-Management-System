import { BadRequestException, Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put, Query, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { ProductsService } from './products.service.js';
import { CreateProductDto } from './dtos/create-product.dto.js';
import { Products } from './entities/products.entity.js';
import { PartialUpdateProductdto } from './dtos/partial-update-product.dto.js';
import { UpdateProductDto } from './dtos/update-product.dto.js';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/roles/roles/roles.decorator.js';
import { JwtGuard } from '../auth/jwtGuard.guard.js';
import { RolesGuard } from '../auth/roles/roles/roles.guard.js';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { mkdirSync } from 'fs';
import { randomUUID } from 'crypto';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}
  
  
@UseGuards(JwtGuard, RolesGuard)
@ApiBearerAuth()
@Roles("Admin")
@Post('create-product')
@UseInterceptors(
  FileInterceptor('image', {
    storage: diskStorage({
      destination: (req, file, callback) => {
        const uploadPath = join(process.cwd(), 'uploads', 'products');

        mkdirSync(uploadPath, { recursive: true });

        callback(null, uploadPath);
      },

      filename: (req, file, callback) => {
        const uniqueName = `${randomUUID()}${extname(file.originalname).toLowerCase()}`;

        callback(null, uniqueName);
      },
    }),

    fileFilter: (req, file, callback) => {
      if (!file.mimetype.startsWith('image/')) {
        return callback(
          new BadRequestException('Only image files are allowed!'),
          false,
        );
      }

      callback(null, true);
    },

    limits: {
      fileSize: 5 * 1024 * 1024,
    },
  }),
)

async createProduct(
  @Body() product: CreateProductDto,
  @UploadedFile() image?: Express.Multer.File,
): Promise<Object> {

  const imageUrl = image
    ? `/uploads/products/${image.filename}`
    : undefined;

  return await this.productsService.createProduct(
    product,
    imageUrl,
  );
}



  @Get('all-product')
  async findProducts(){
    return await this.productsService.findAllProducts();
  }

  @UseGuards(JwtGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles("Admin")
  @Get('findOne/:id')
  async findOneProduct(@Param('id') id: number): Promise<Products | string> {
    return await this.productsService.findOneProduct(id);
  }

  @Get('searchByName')
  async searchProductByName(@Query('name') name: string): Promise<Object | string> {
    return await this.productsService.searchProductByName(name);
  }

  @UseGuards(JwtGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles("Manager", "Admin")
  @Patch(':id')
  async updateProductPartially(@Body() product:PartialUpdateProductdto,@Param('id',ParseIntPipe) id:number,):Promise<Object | string>{
    return await this.productsService.updateProduct(id,product);
  }

  // @UseGuards(JwtGuard, RolesGuard)
  // @ApiBearerAuth()
  // @Roles("Manager", "Admin")
  // @Put(':id')
  // async replaceProduct(@Body() product:PartialUpdateProductdto,@Param('id',ParseIntPipe) id:number,):Promise<Object | string>{
  //   return await this.productsService.updateProduct(id,product);
  // }

  @UseGuards(JwtGuard, RolesGuard)
  @ApiBearerAuth()
  @Roles("Manager", "Admin")
  @Delete(':id')
  async deleteProductByIdSoft(@Param('id', ParseIntPipe) id: number): Promise<string> {
    return await this.productsService.deleteproductByIdSoft(id);
  }

  
  
}
