import { Module } from '@nestjs/common';
import { ProductsService } from './products.service.js';
import { ProductsController } from './products.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Products } from './entities/products.entity.js';
import { ProductCatagory } from '../product-category/entities/product-category.entity.js';

@Module({
  imports:[TypeOrmModule.forFeature([Products, ProductCatagory])],
  controllers: [ProductsController],
  providers: [ProductsService],
 
})
export class ProductsModule {}
