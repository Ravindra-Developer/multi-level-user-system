import swaggerJSDoc from 'swagger-jsdoc';
import env from './env';

const options: swaggerJSDoc.Options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Multi-Level User Management System API',
            version: '1.0.0',
            description: 'API documentation for the Multi-Level User Management System',
            contact: {
                name: 'API Support',
            },
        },
        servers: [
            {
                url: `http://localhost:${env.PORT}`,
                description: env.NODE_ENV === 'production' ? 'Production server' : 'Development server',
            },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
        },
        security: [
            {
                bearerAuth: [],
            },
        ],
    },
    apis: [
        env.NODE_ENV === 'production' ? './dist/routes/*.js' : './src/routes/*.ts',
        env.NODE_ENV === 'production' ? './dist/models/*.js' : './src/models/*.ts'
    ], // Path to the API docs
};

const swaggerSpec = swaggerJSDoc(options);

export default swaggerSpec;
