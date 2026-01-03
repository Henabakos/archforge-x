/**
 * Authentication Template Generator
 * 
 * Generates JWT authentication for Express and NestJS
 * Includes middleware, strategies, decorators, and utilities
 */

// ============================================
// Express JWT Middleware
// ============================================
export function generateExpressJwtMiddleware(): string {
    return `import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "../../config";
import { UnauthorizedError } from "../errors";

export interface JwtPayload {
    sub: string;
    email: string;
    iat?: number;
    exp?: number;
}

export interface AuthenticatedRequest extends Request {
    user?: JwtPayload;
}

/**
 * JWT Authentication Middleware
 * Validates Bearer token and attaches user to request
 */
export const authMiddleware = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
): void => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            throw new UnauthorizedError("No authorization header provided");
        }

        const [bearer, token] = authHeader.split(" ");

        if (bearer !== "Bearer" || !token) {
            throw new UnauthorizedError("Invalid authorization format. Use: Bearer <token>");
        }

        const decoded = jwt.verify(token, config.auth.jwtSecret) as JwtPayload;
        req.user = decoded;
        next();
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            next(new UnauthorizedError("Invalid or expired token"));
        } else if (error instanceof jwt.TokenExpiredError) {
            next(new UnauthorizedError("Token has expired"));
        } else {
            next(error);
        }
    }
};

/**
 * Optional Auth Middleware
 * Attaches user if token present, but doesn't require it
 */
export const optionalAuthMiddleware = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
): void => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return next();
        }

        const [bearer, token] = authHeader.split(" ");

        if (bearer === "Bearer" && token) {
            const decoded = jwt.verify(token, config.auth.jwtSecret) as JwtPayload;
            req.user = decoded;
        }

        next();
    } catch {
        // Silently continue without user for optional auth
        next();
    }
};
`;
}

// ============================================
// Express Auth Service
// ============================================
export function generateExpressAuthService(): string {
    return `import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { config } from "../../config";
import { UnauthorizedError } from "../errors";
import { JwtPayload } from "../middleware/auth.middleware";

export interface TokenPair {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
}

export interface LoginCredentials {
    email: string;
    password: string;
}

export interface RegisterData extends LoginCredentials {
    name: string;
}

/**
 * Authentication Service
 * Handles JWT generation, validation, and password hashing
 */
export class AuthService {
    private readonly saltRounds = 12;
    private readonly accessTokenExpiry = "15m";
    private readonly refreshTokenExpiry = "7d";

    /**
     * Hash a password using bcrypt
     */
    async hashPassword(password: string): Promise<string> {
        return bcrypt.hash(password, this.saltRounds);
    }

    /**
     * Verify password against hash
     */
    async verifyPassword(password: string, hash: string): Promise<boolean> {
        return bcrypt.compare(password, hash);
    }

    /**
     * Generate JWT token pair (access + refresh)
     */
    generateTokens(payload: Omit<JwtPayload, "iat" | "exp">): TokenPair {
        const accessToken = jwt.sign(payload, config.auth.jwtSecret, {
            expiresIn: this.accessTokenExpiry,
        });

        const refreshToken = jwt.sign(
            { ...payload, type: "refresh" },
            config.auth.jwtRefreshSecret,
            { expiresIn: this.refreshTokenExpiry }
        );

        return {
            accessToken,
            refreshToken,
            expiresIn: 900, // 15 minutes in seconds
        };
    }

    /**
     * Verify and decode access token
     */
    verifyAccessToken(token: string): JwtPayload {
        try {
            return jwt.verify(token, config.auth.jwtSecret) as JwtPayload;
        } catch (error) {
            throw new UnauthorizedError("Invalid access token");
        }
    }

    /**
     * Verify and decode refresh token
     */
    verifyRefreshToken(token: string): JwtPayload & { type: string } {
        try {
            const decoded = jwt.verify(token, config.auth.jwtRefreshSecret) as JwtPayload & { type: string };
            if (decoded.type !== "refresh") {
                throw new UnauthorizedError("Invalid refresh token");
            }
            return decoded;
        } catch (error) {
            throw new UnauthorizedError("Invalid refresh token");
        }
    }

    /**
     * Refresh access token using refresh token
     */
    refreshAccessToken(refreshToken: string): TokenPair {
        const decoded = this.verifyRefreshToken(refreshToken);
        return this.generateTokens({ sub: decoded.sub, email: decoded.email });
    }
}

// Singleton instance
let authServiceInstance: AuthService | null = null;

export function getAuthService(): AuthService {
    if (!authServiceInstance) {
        authServiceInstance = new AuthService();
    }
    return authServiceInstance;
}
`;
}

// ============================================
// Express Auth Routes
// ============================================
export function generateExpressAuthRoutes(): string {
    return `import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { StatusCodes } from "http-status-codes";
import { getAuthService } from "../services/auth.service";
import { getUserRepository } from "../../infrastructure/database/repositories/user.repository";
import { UnauthorizedError, BadRequestError, ConflictError } from "../errors";
import { authMiddleware, AuthenticatedRequest } from "../middleware/auth.middleware";
import { successResponse } from "../../infrastructure/http/response";

const router = Router();

// Validation schemas
const loginSchema = z.object({
    email: z.string().email("Invalid email format"),
    password: z.string().min(8, "Password must be at least 8 characters"),
});

const registerSchema = z.object({
    email: z.string().email("Invalid email format"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    name: z.string().min(2, "Name must be at least 2 characters"),
});

const refreshSchema = z.object({
    refreshToken: z.string().min(1, "Refresh token is required"),
});

/**
 * POST /auth/register
 * Register a new user
 */
router.post("/register", async (req: Request, res: Response, next: NextFunction) => {
    try {
        const data = registerSchema.parse(req.body);
        const authService = getAuthService();
        const userRepo = getUserRepository();

        // Check if user exists
        const existingUser = await userRepo.findByEmail(data.email);
        if (existingUser) {
            throw new ConflictError("User with this email already exists");
        }

        // Hash password and create user
        const passwordHash = await authService.hashPassword(data.password);
        const user = await userRepo.create({
            email: data.email,
            name: data.name,
            passwordHash,
        });

        // Generate tokens
        const tokens = authService.generateTokens({
            sub: user.id,
            email: user.email,
        });

        return successResponse(res, {
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
            },
            ...tokens,
        }, StatusCodes.CREATED);
    } catch (error) {
        next(error);
    }
});

/**
 * POST /auth/login
 * Authenticate user and return tokens
 */
router.post("/login", async (req: Request, res: Response, next: NextFunction) => {
    try {
        const data = loginSchema.parse(req.body);
        const authService = getAuthService();
        const userRepo = getUserRepository();

        // Find user
        const user = await userRepo.findByEmail(data.email);
        if (!user || !user.passwordHash) {
            throw new UnauthorizedError("Invalid email or password");
        }

        // Verify password
        const isValid = await authService.verifyPassword(data.password, user.passwordHash);
        if (!isValid) {
            throw new UnauthorizedError("Invalid email or password");
        }

        // Check if user is active
        if (!user.isActive) {
            throw new UnauthorizedError("Account is deactivated");
        }

        // Generate tokens
        const tokens = authService.generateTokens({
            sub: user.id,
            email: user.email,
        });

        return successResponse(res, {
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
            },
            ...tokens,
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /auth/refresh
 * Refresh access token
 */
router.post("/refresh", async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { refreshToken } = refreshSchema.parse(req.body);
        const authService = getAuthService();

        const tokens = authService.refreshAccessToken(refreshToken);

        return successResponse(res, tokens);
    } catch (error) {
        next(error);
    }
});

/**
 * GET /auth/me
 * Get current authenticated user
 */
router.get("/me", authMiddleware, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
        const userRepo = getUserRepository();
        const user = await userRepo.findById(req.user!.sub);

        if (!user) {
            throw new UnauthorizedError("User not found");
        }

        return successResponse(res, {
            id: user.id,
            email: user.email,
            name: user.name,
            createdAt: user.createdAt,
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /auth/logout
 * Logout user (client should discard tokens)
 */
router.post("/logout", authMiddleware, (req: AuthenticatedRequest, res: Response) => {
    // In a production app, you'd blacklist the token here
    return successResponse(res, { message: "Logged out successfully" });
});

export default router;
`;
}

// ============================================
// Express Auth Config Extension
// ============================================
export function generateExpressAuthConfig(): string {
    return `
    auth: {
        jwtSecret: process.env.JWT_SECRET || "change-me-in-production-min-32-chars",
        jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || "change-me-refresh-secret-min-32",
        jwtExpiresIn: process.env.JWT_EXPIRES_IN || "15m",
        bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || "12", 10),
    },`;
}

// ============================================
// NestJS Auth Module
// ============================================
export function generateNestJSAuthModule(): string {
    return `import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Module({
    imports: [
        PassportModule.register({ defaultStrategy: 'jwt' }),
        JwtModule.registerAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (configService: ConfigService) => ({
                secret: configService.get<string>('JWT_SECRET', 'change-me-in-production'),
                signOptions: {
                    expiresIn: configService.get<string>('JWT_EXPIRES_IN', '15m'),
                },
            }),
        }),
    ],
    controllers: [AuthController],
    providers: [AuthService, JwtStrategy, JwtAuthGuard],
    exports: [AuthService, JwtAuthGuard, JwtModule],
})
export class AuthModule {}
`;
}

// ============================================
// NestJS Auth Service
// ============================================
export function generateNestJSAuthService(): string {
    return `import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';

export interface JwtPayload {
    sub: string;
    email: string;
}

export interface TokenPair {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
}

export interface LoginDto {
    email: string;
    password: string;
}

export interface RegisterDto extends LoginDto {
    name: string;
}

@Injectable()
export class AuthService {
    private readonly saltRounds = 12;

    constructor(
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService,
    ) {}

    /**
     * Hash a password using bcrypt
     */
    async hashPassword(password: string): Promise<string> {
        return bcrypt.hash(password, this.saltRounds);
    }

    /**
     * Verify password against hash
     */
    async verifyPassword(password: string, hash: string): Promise<boolean> {
        return bcrypt.compare(password, hash);
    }

    /**
     * Generate JWT token pair
     */
    generateTokens(payload: JwtPayload): TokenPair {
        const accessToken = this.jwtService.sign(payload);
        
        const refreshToken = this.jwtService.sign(
            { ...payload, type: 'refresh' },
            {
                secret: this.configService.get<string>('JWT_REFRESH_SECRET', 'refresh-secret'),
                expiresIn: '7d',
            },
        );

        return {
            accessToken,
            refreshToken,
            expiresIn: 900, // 15 minutes in seconds
        };
    }

    /**
     * Verify access token
     */
    verifyAccessToken(token: string): JwtPayload {
        try {
            return this.jwtService.verify<JwtPayload>(token);
        } catch {
            throw new UnauthorizedException('Invalid access token');
        }
    }

    /**
     * Verify refresh token and generate new token pair
     */
    refreshTokens(refreshToken: string): TokenPair {
        try {
            const decoded = this.jwtService.verify<JwtPayload & { type: string }>(refreshToken, {
                secret: this.configService.get<string>('JWT_REFRESH_SECRET', 'refresh-secret'),
            });

            if (decoded.type !== 'refresh') {
                throw new UnauthorizedException('Invalid refresh token');
            }

            return this.generateTokens({ sub: decoded.sub, email: decoded.email });
        } catch {
            throw new UnauthorizedException('Invalid refresh token');
        }
    }

    /**
     * Validate user credentials
     */
    async validateUser(email: string, password: string, passwordHash: string): Promise<boolean> {
        return this.verifyPassword(password, passwordHash);
    }
}
`;
}

// ============================================
// NestJS JWT Strategy
// ============================================
export function generateNestJSJwtStrategy(): string {
    return `import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../auth.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor(private readonly configService: ConfigService) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: configService.get<string>('JWT_SECRET', 'change-me-in-production'),
        });
    }

    /**
     * Validate JWT payload
     * Called automatically by Passport after token verification
     */
    async validate(payload: JwtPayload): Promise<JwtPayload> {
        if (!payload.sub || !payload.email) {
            throw new UnauthorizedException('Invalid token payload');
        }
        return payload;
    }
}
`;
}

// ============================================
// NestJS Auth Guard
// ============================================
export function generateNestJSJwtAuthGuard(): string {
    return `import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
    constructor(private reflector: Reflector) {
        super();
    }

    canActivate(context: ExecutionContext) {
        // Check if route is marked as public
        const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);

        if (isPublic) {
            return true;
        }

        return super.canActivate(context);
    }

    handleRequest(err: any, user: any, info: any) {
        if (err || !user) {
            throw err || new UnauthorizedException('Authentication required');
        }
        return user;
    }
}
`;
}

// ============================================
// NestJS Auth Decorators
// ============================================
export function generateNestJSAuthDecorators(): string {
    return `import { SetMetadata, createParamDecorator, ExecutionContext, applyDecorators, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';

/**
 * Mark route as public (no auth required)
 */
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * Get current user from request
 * Usage: @CurrentUser() user: JwtPayload
 */
export const CurrentUser = createParamDecorator(
    (data: string | undefined, ctx: ExecutionContext) => {
        const request = ctx.switchToHttp().getRequest();
        const user = request.user;

        return data ? user?.[data] : user;
    },
);

/**
 * Combined Auth decorator
 * Applies JWT guard and Swagger documentation
 * Usage: @Auth()
 */
export const Auth = () =>
    applyDecorators(
        UseGuards(JwtAuthGuard),
        ApiBearerAuth(),
        ApiUnauthorizedResponse({ description: 'Unauthorized' }),
    );

/**
 * Get user ID directly
 * Usage: @UserId() userId: string
 */
export const UserId = () => CurrentUser('sub');
`;
}

// ============================================
// NestJS Auth Controller
// ============================================
export function generateNestJSAuthController(): string {
    return `import {
    Controller,
    Post,
    Get,
    Body,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AuthService, LoginDto, RegisterDto, TokenPair } from './auth.service';
import { Public, Auth, CurrentUser } from './decorators/auth.decorators';
import { JwtPayload } from './auth.service';

// DTOs with validation would go here in a production app
// Using inline types for simplicity

@ApiTags('auth')
@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) {}

    @Public()
    @Post('register')
    @ApiOperation({ summary: 'Register a new user' })
    @ApiResponse({ status: 201, description: 'User registered successfully' })
    @ApiResponse({ status: 409, description: 'User already exists' })
    async register(@Body() dto: RegisterDto): Promise<{ message: string }> {
        // In production, inject UserRepository and create user
        // const passwordHash = await this.authService.hashPassword(dto.password);
        // const user = await this.userRepo.create({ ...dto, passwordHash });
        // const tokens = this.authService.generateTokens({ sub: user.id, email: user.email });
        
        return { message: 'Registration endpoint - implement with UserRepository' };
    }

    @Public()
    @Post('login')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Login with credentials' })
    @ApiResponse({ status: 200, description: 'Login successful' })
    @ApiResponse({ status: 401, description: 'Invalid credentials' })
    async login(@Body() dto: LoginDto): Promise<{ message: string }> {
        // In production:
        // const user = await this.userRepo.findByEmail(dto.email);
        // if (!user || !await this.authService.verifyPassword(dto.password, user.passwordHash)) {
        //     throw new UnauthorizedException('Invalid credentials');
        // }
        // return this.authService.generateTokens({ sub: user.id, email: user.email });

        return { message: 'Login endpoint - implement with UserRepository' };
    }

    @Public()
    @Post('refresh')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Refresh access token' })
    @ApiResponse({ status: 200, description: 'Token refreshed' })
    @ApiResponse({ status: 401, description: 'Invalid refresh token' })
    async refresh(@Body('refreshToken') refreshToken: string): Promise<TokenPair> {
        return this.authService.refreshTokens(refreshToken);
    }

    @Auth()
    @Get('me')
    @ApiOperation({ summary: 'Get current user profile' })
    @ApiResponse({ status: 200, description: 'Current user data' })
    async getProfile(@CurrentUser() user: JwtPayload): Promise<JwtPayload> {
        // In production, fetch full user from database
        return user;
    }

    @Auth()
    @Post('logout')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Logout user' })
    @ApiResponse({ status: 200, description: 'Logged out successfully' })
    async logout(): Promise<{ message: string }> {
        // In production, blacklist token or clear refresh token from DB
        return { message: 'Logged out successfully' };
    }
}
`;
}

// ============================================
// NestJS Public Decorator (separate file)
// ============================================
export function generateNestJSPublicDecorator(): string {
    return `import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Mark a route as public (no authentication required)
 * Usage: @Public()
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
`;
}
