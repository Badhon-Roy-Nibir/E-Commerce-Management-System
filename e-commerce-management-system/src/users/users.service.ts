import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Users } from './entities/users.entity.js';
import { CreateUserDto } from './dtos/create-users.dto.js';
import { Roles } from '../roles/entities/roles.entity.js';
import { NotFoundError } from 'rxjs';
import { UpdateUsersDto } from './dtos/update-users.dto.js';
import * as bcrypt from 'bcrypt';
import { use } from 'passport';
import { MailerService } from '../mailer/mailer.service.js';
@Injectable()
export class UsersService {

    constructor(@InjectRepository(Users) private readonly userRepo: Repository<Users>, 
                @InjectRepository(Roles) private readonly roleRepo: Repository<Roles>,
                private readonly mailerService: MailerService)
                {}

    async createUser(user: CreateUserDto): Promise<object>{
        try{
            const CUSTOMER_ROLE_ID = 3;
            const role = await this.roleRepo.findOne({
                where: {
                    roleId: CUSTOMER_ROLE_ID,
                }
            });
            if(!role){
                return{
                    message: "Role doesnot exist"
                }
            }
            const email = await this.userRepo.findOne({
                where: {
                    email: user.email
                }
            });
            if(email){
                return {
                    message: `${user.email} already exisits with another user`
                }
            }

            const hasPass = await bcrypt.hash(user.password,10);
            user.password = hasPass;
            const newUser = await this.userRepo.create({
                name: user.name,
                email: user.email,
                password: user.password,
                isActive: true,
                role: role
            });
            if(newUser){
                await this.userRepo.save(newUser);
                const emailUser = {
                    name: newUser.name,
                    email: newUser.email,
                }
                await this.mailerService.sendWelcomeEmail(emailUser.email,emailUser.name);

                return {
                    message: "New User Created!",
                    data: newUser
                }
            }else{
                return {
                    message: "User not created!"
                }
            }
        }catch(error){
            console.log(error);
            throw new BadRequestException("No User found!");
        }

    }

    
async getAllUsers(): Promise<object> {
  try {
    const users = await this.userRepo.find({
      select: {
        userId: true,
        name: true,
        email: true,
        isActive: true,
        role: {
          name: true,
        },
        address: {
          city: true,
          country: true,
          line1: true,
          phone: true,
          isDefault: true,
        },
      },
      relations: {
        role: true,
        address: true,
      },
    });

    return {
      message: "All Users",
      data: users.map((user) => ({
        userId: user.userId,
        name: user.name,
        email: user.email,
        isActive: user.isActive,
        roleName: user.role?.name || "Customer",
        address: user.address,
      })),
    };
  } catch (error) {
    console.error("Failed to retrieve users:", error);
    throw new BadRequestException("Failed to retrieve users!");
  }
}

    async getUserById(id: number): Promise<Users | string>{
        try{
            const user = await this.userRepo.findOne({
                where: {
                    userId: id
                },
                relations: {
                    role: true,
                    address: true
                }
            });
            if(user){
                return user;
            }else{
                return `User with id ${id} not found!`;
            }
        }catch{
            throw new BadRequestException("User not found!");
        }

    }
    async getUserByEmail(email: string): Promise<Users | string>{
        try{
            const user = await this.userRepo.findOne({
                where: {
                    email: email
                },
                relations: {
                    role: true,
                    address: true
                }
            });
            if(user){
                return user;
            }else{
                return `User with id ${email} not found!`;
            }
        }catch{
            throw new BadRequestException("User not found!");
        }

    }
    
    async updateUser(id: number, user: UpdateUsersDto): Promise<object>{
        try{

            const updatedUser = await this.userRepo.findOne({
                where: {
                    userId: id,
                }
            });
            if(updatedUser){
                const res = (await this.userRepo.update(id, user)).affected;
                if(res != null && res > 0){
                    return {
                        message: `user with id ${id} updated`
                    }
                }else{
                    return {
                        message: `user with id ${id} not updated`
                    }
                }
            }else{
                return{
                    message: `user with id ${id} not found`
                }
            }
        }catch{
            throw new BadRequestException("No users!");
        }
    }

   
async updateMyProfile(
  userId: number,
  name: string,
  email: string
): Promise<object> {
  try {
    const user = await this.userRepo.findOne({
      where: { userId }
    });

    if (!user) {
      throw new NotFoundException("User not found!");
    }

    // Check whether another user already uses this email
    const existingEmail = await this.userRepo.findOne({
      where: { email }
    });

    if (existingEmail && existingEmail.userId !== userId) {
      throw new BadRequestException(
        "This email is already used by another user!"
      );
    }

    await this.userRepo.update(userId, {
      name,
      email
    });

    const updatedUser = await this.userRepo.findOne({
      where: { userId },
      relations: {
        role: true,
        address: true
      }
    });

    return {
      message: "Profile updated successfully!",
      data: {
        userId: updatedUser?.userId,
        name: updatedUser?.name,
        email: updatedUser?.email,
        isActive: updatedUser?.isActive,
        address: updatedUser?.address
      }
    };

  } catch (error) {
    if (
      error instanceof NotFoundException ||
      error instanceof BadRequestException
    ) {
      throw error;
    }

    throw new BadRequestException("Profile update failed!");
  }
}

    async deleteUser(id: number): Promise<object>{
        try{

            const user = await this.userRepo.findOne({
                where: {
                    userId: id
                }
            });
            if(user){
                const res = (await this.userRepo.softDelete(id)).affected;
                if(res !=null && res > 0){
                    return{
                        message: `User with id ${id} deleted`
                    }
                }else{
                    return{
                        message: `User with id ${id} not deleted`
                    }
                }
            }else{
                return {
                    message: `User with id ${id} not found`
                }
            }
        }catch{
            throw new BadRequestException("UserNot Found")
        }

    }
    async toggleIsActive(id: number): Promise<object>{
        try{
            const user = await this.userRepo.findOne({
                where: {
                    userId: id
                },
                select: {
                    userId: true,
                    name: true,
                    isActive: true
                }
            });
            if(user){
                user.isActive = !user.isActive;
                const updateUser = (await this.userRepo.update(id, user)).affected;
                if(updateUser != null && updateUser > 0){
                    return{
                        message: `User with id ${id} toggled!`,
                        data: user
                    }

                }else{
                    return{
                        message: `User with id ${id} not toggled!`,
                    }
                }

            }else{
                return{
                    message: `User with id ${id} not found!`,

                }
            }
        }catch{
            throw new BadRequestException("User not found!");
        }

    }



}
