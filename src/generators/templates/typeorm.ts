/**
 * TypeORM Template Generator
 * 
 * Generates TypeORM entities, repositories, and configuration
 * Framework-agnostic template generation for Express and NestJS
 */

import { GeneratorOptions } from "../base";

export interface TypeORMConfig {
    database: "postgresql" | "mysql" | "sqlite" | "mongodb";
    framework: "express" | "nestjs";
    architecture?: "ddd" | "clean" | "layered";
}

// ============================================
// Base Entity Template
// ============================================
export function generateBaseEntity(framework: string): string {
    if (framework === "nestjs") {
        return `import {
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  BaseEntity as TypeORMBaseEntity,
} from 'typeorm';

/**
 * Base Entity with common fields
 * All entities should extend this class
 */
export abstract class BaseEntity extends TypeORMBaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
`;
    }

    // Express version (without ActiveRecord pattern)
    return `import {
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Base Entity with common fields
 * All entities should extend this class
 */
export abstract class BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
`;
}

// ============================================
// User Entity Template
// ============================================
export function generateUserEntity(framework: string): string {
    if (framework === "nestjs") {
        return `import { Entity, Column, Index } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('users')
export class UserEntity extends BaseEntity {
  @Column({ unique: true })
  @Index()
  email!: string;

  @Column()
  name!: string;

  @Column({ nullable: true })
  passwordHash?: string;

  @Column({ default: true })
  isActive!: boolean;

  /**
   * Convert to domain model
   */
  toDomain(): UserEntity {
    return this;
  }

  /**
   * Create from domain model
   */
  static fromDomain(data: Partial<UserEntity>): UserEntity {
    const entity = new UserEntity();
    Object.assign(entity, data);
    return entity;
  }
}
`;
    }

    // Express version
    return `import { Entity, Column, Index } from 'typeorm';
import { BaseEntity } from './base.entity';

@Entity('users')
export class UserEntity extends BaseEntity {
  @Column({ unique: true })
  @Index()
  email!: string;

  @Column()
  name!: string;

  @Column({ nullable: true, name: 'password_hash' })
  passwordHash?: string;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  /**
   * Convert to domain model
   */
  toDomain(): UserEntity {
    return this;
  }

  /**
   * Create from domain model
   */
  static fromDomain(data: Partial<UserEntity>): UserEntity {
    const entity = new UserEntity();
    Object.assign(entity, data);
    return entity;
  }
}
`;
}

// ============================================
// Entity Index Export
// ============================================
export function generateEntityIndex(): string {
    return `export * from './base.entity';
export * from './user.entity';
`;
}

// ============================================
// Express Repository Template
// ============================================
export function generateExpressRepository(): string {
    return `import { Repository, FindOptionsWhere, DeepPartial } from 'typeorm';
import { AppDataSource } from '../config/data-source';
import { UserEntity } from '../entities/user.entity';

export interface PaginationOptions {
  skip?: number;
  take?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
}

/**
 * Generic Base Repository for TypeORM
 * Provides common CRUD operations
 */
export abstract class BaseRepository<T extends { id: string }> {
  protected abstract repository: Repository<T>;

  async findAll(options: PaginationOptions = {}): Promise<PaginatedResult<T>> {
    const [data, total] = await this.repository.findAndCount({
      skip: options.skip,
      take: options.take,
      order: { createdAt: 'DESC' } as any,
    });
    return { data, total };
  }

  async findById(id: string): Promise<T | null> {
    return this.repository.findOne({ where: { id } as FindOptionsWhere<T> });
  }

  async create(data: DeepPartial<T>): Promise<T> {
    const entity = this.repository.create(data);
    return this.repository.save(entity);
  }

  async update(id: string, data: DeepPartial<T>): Promise<T> {
    await this.repository.update(id, data as any);
    return this.findById(id) as Promise<T>;
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete(id);
  }

  async exists(where: FindOptionsWhere<T>): Promise<boolean> {
    const count = await this.repository.count({ where });
    return count > 0;
  }
}

/**
 * User Repository Implementation
 */
export class UserRepository extends BaseRepository<UserEntity> {
  protected repository: Repository<UserEntity>;

  constructor() {
    super();
    this.repository = AppDataSource.getRepository(UserEntity);
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return this.repository.findOne({ where: { email } });
  }

  async findActiveUsers(options: PaginationOptions = {}): Promise<PaginatedResult<UserEntity>> {
    const [data, total] = await this.repository.findAndCount({
      where: { isActive: true },
      skip: options.skip,
      take: options.take,
      order: { createdAt: 'DESC' },
    });
    return { data, total };
  }

  async deactivate(id: string): Promise<UserEntity> {
    await this.repository.update(id, { isActive: false });
    return this.findById(id) as Promise<UserEntity>;
  }
}

// Singleton instance for dependency injection
let userRepositoryInstance: UserRepository | null = null;

export function getUserRepository(): UserRepository {
  if (!userRepositoryInstance) {
    userRepositoryInstance = new UserRepository();
  }
  return userRepositoryInstance;
}
`;
}

// ============================================
// Express Data Source Configuration
// ============================================
export function generateExpressDataSource(database: string): string {
    const dbType = database === "postgresql" ? "postgres" : database;
    
    return `import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import { config } from './index';

// Import all entities
import { UserEntity } from '../entities/user.entity';

const baseConfig: DataSourceOptions = {
  type: '${dbType}' as any,
  url: config.database.url,
  synchronize: config.app.isDevelopment, // Never use in production!
  logging: config.app.isDevelopment ? ['query', 'error'] : ['error'],
  entities: [UserEntity],
  migrations: ['src/migrations/*.ts'],
  subscribers: [],
  ${database === 'sqlite' ? '' : `
  // Connection pool settings
  extra: {
    max: 10,
    idleTimeoutMillis: 30000,
  },`}
};

export const AppDataSource = new DataSource(baseConfig);

/**
 * Initialize database connection
 */
export async function initializeDatabase(): Promise<void> {
  try {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
      console.log('✅ Database connection established');
    }
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    throw error;
  }
}

/**
 * Close database connection
 */
export async function closeDatabase(): Promise<void> {
  if (AppDataSource.isInitialized) {
    await AppDataSource.destroy();
    console.log('Database connection closed');
  }
}
`;
}

// ============================================
// NestJS TypeORM Module Template
// ============================================
export function generateNestJSTypeORMModule(database: string): string {
    const dbType = database === "postgresql" ? "postgres" : database;
    
    return `import { Module, Global } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService, ConfigModule } from '@nestjs/config';
import { UserEntity } from './entities/user.entity';

// Export all entities for use in other modules
export const entities = [UserEntity];

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: '${dbType}' as any,
        url: configService.get<string>('DATABASE_URL'),
        entities: entities,
        synchronize: configService.get('NODE_ENV') === 'development',
        logging: configService.get('NODE_ENV') === 'development' ? ['query', 'error'] : ['error'],
        autoLoadEntities: true,
        ${database === 'sqlite' ? '' : `
        // Connection pool
        extra: {
          max: 10,
        },`}
      }),
    }),
    TypeOrmModule.forFeature(entities),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
`;
}

// ============================================
// NestJS User Repository (with DI)
// ============================================
export function generateNestJSUserRepository(): string {
    return `import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere, DeepPartial } from 'typeorm';
import { UserEntity } from '../entities/user.entity';

export interface PaginationOptions {
  skip?: number;
  take?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
}

@Injectable()
export class UserRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly repository: Repository<UserEntity>,
  ) {}

  async findAll(options: PaginationOptions = {}): Promise<PaginatedResult<UserEntity>> {
    const [data, total] = await this.repository.findAndCount({
      skip: options.skip,
      take: options.take,
      order: { createdAt: 'DESC' },
    });
    return { data, total };
  }

  async findById(id: string): Promise<UserEntity | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return this.repository.findOne({ where: { email } });
  }

  async create(data: DeepPartial<UserEntity>): Promise<UserEntity> {
    const entity = this.repository.create(data);
    return this.repository.save(entity);
  }

  async update(id: string, data: DeepPartial<UserEntity>): Promise<UserEntity> {
    await this.repository.update(id, data);
    return this.findById(id) as Promise<UserEntity>;
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete(id);
  }

  async findActiveUsers(options: PaginationOptions = {}): Promise<PaginatedResult<UserEntity>> {
    const [data, total] = await this.repository.findAndCount({
      where: { isActive: true },
      skip: options.skip,
      take: options.take,
      order: { createdAt: 'DESC' },
    });
    return { data, total };
  }

  async deactivate(id: string): Promise<UserEntity> {
    await this.repository.update(id, { isActive: false });
    return this.findById(id) as Promise<UserEntity>;
  }

  async existsByEmail(email: string): Promise<boolean> {
    const count = await this.repository.count({ where: { email } });
    return count > 0;
  }
}
`;
}

// ============================================
// Data Mapper - Domain <-> Entity Mapping
// ============================================
export function generateUserMapper(): string {
    return `import { UserEntity } from '../entities/user.entity';

/**
 * User Domain Model
 * Represents the business logic view of a User
 */
export interface UserDomain {
  id: string;
  email: string;
  name: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * User Mapper
 * Handles conversion between domain models and persistence entities
 */
export class UserMapper {
  /**
   * Convert UserEntity to Domain Model
   */
  static toDomain(entity: UserEntity): UserDomain {
    return {
      id: entity.id,
      email: entity.email,
      name: entity.name,
      isActive: entity.isActive,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  /**
   * Convert Domain Model to UserEntity (for persistence)
   */
  static toEntity(domain: Partial<UserDomain>): Partial<UserEntity> {
    const entity: Partial<UserEntity> = {};
    
    if (domain.id !== undefined) entity.id = domain.id;
    if (domain.email !== undefined) entity.email = domain.email;
    if (domain.name !== undefined) entity.name = domain.name;
    if (domain.isActive !== undefined) entity.isActive = domain.isActive;
    
    return entity;
  }

  /**
   * Convert array of entities to domain models
   */
  static toDomainList(entities: UserEntity[]): UserDomain[] {
    return entities.map(entity => this.toDomain(entity));
  }
}
`;
}

// ============================================
// Generic Repository Interface (for DI)
// ============================================
export function generateRepositoryInterface(): string {
    return `/**
 * Generic Repository Interface
 * Defines the contract for all repositories
 */
export interface IRepository<T, ID = string> {
  findAll(options?: { skip?: number; take?: number }): Promise<{ data: T[]; total: number }>;
  findById(id: ID): Promise<T | null>;
  create(data: Partial<T>): Promise<T>;
  update(id: ID, data: Partial<T>): Promise<T>;
  delete(id: ID): Promise<void>;
}

/**
 * User Repository Interface
 * Extends base repository with user-specific methods
 */
export interface IUserRepository<T> extends IRepository<T> {
  findByEmail(email: string): Promise<T | null>;
  existsByEmail(email: string): Promise<boolean>;
  findActiveUsers(options?: { skip?: number; take?: number }): Promise<{ data: T[]; total: number }>;
  deactivate(id: string): Promise<T>;
}

/**
 * Repository Token for Dependency Injection
 */
export const USER_REPOSITORY = Symbol('IUserRepository');
`;
}

// ============================================
// NestJS Repository Module
// ============================================
export function generateNestJSRepositoryModule(): string {
    return `import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from '../entities/user.entity';
import { UserRepository } from './user.repository';
import { USER_REPOSITORY } from './repository.interface';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity])],
  providers: [
    UserRepository,
    {
      provide: USER_REPOSITORY,
      useClass: UserRepository,
    },
  ],
  exports: [UserRepository, USER_REPOSITORY],
})
export class RepositoryModule {}
`;
}

// ============================================
// Express Database Initialization
// ============================================
export function generateExpressDatabaseInit(): string {
    return `import { AppDataSource, initializeDatabase, closeDatabase } from './config/data-source';
import { logger } from './infrastructure/logger';

/**
 * Database lifecycle management
 */
export async function bootstrapDatabase(): Promise<void> {
  try {
    await initializeDatabase();
    logger.info('Database initialized successfully');
    
    // Run pending migrations in production
    if (process.env.NODE_ENV === 'production') {
      const pendingMigrations = await AppDataSource.showMigrations();
      if (pendingMigrations) {
        logger.info('Running pending migrations...');
        await AppDataSource.runMigrations();
        logger.info('Migrations completed');
      }
    }
  } catch (error) {
    logger.error('Failed to initialize database', { error });
    throw error;
  }
}

/**
 * Graceful shutdown handler
 */
export async function shutdownDatabase(): Promise<void> {
  try {
    await closeDatabase();
    logger.info('Database connection closed gracefully');
  } catch (error) {
    logger.error('Error closing database connection', { error });
  }
}

// Handle process termination
process.on('SIGINT', async () => {
  await shutdownDatabase();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await shutdownDatabase();
  process.exit(0);
});
`;
}
