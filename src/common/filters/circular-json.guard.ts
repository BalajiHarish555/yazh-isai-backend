import { ExceptionFilter, Catch, ArgumentsHost, HttpException } from '@nestjs/common';

@Catch()
export class CircularJsonGuardFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    // If the error is about circular JSON, send a clean text reply — never try to JSON-serialize it again.
    if (exception instanceof TypeError && String(exception).includes('circular')) {
      if (!response.headersSent) {
        response.status(500).type('text/plain').send('Internal server error');
      }
      return;
    }

    // Fallback: if it's a plain Error with no status, send 500 as plain text.
    if (exception instanceof Error && !(exception instanceof HttpException)) {
      if (!response.headersSent) {
        response.status(500).type('text/plain').send(exception.message || 'Internal server error');
      }
      return;
    }

    // Let NestJS handle everything else normally.
    throw exception;
  }
}
