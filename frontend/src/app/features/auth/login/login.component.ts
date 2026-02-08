import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../../core/services/auth.service';
import { SseService } from '../../../core/services/sse.service';
import { environment } from '../../../../environments/environment';

declare const hcaptcha: any;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent {
  private authService = inject(AuthService);
  private sseService = inject(SseService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  username = '';
  password = '';
  hCaptchaSiteKey = environment.hCaptchaSiteKey;

  showPassword = signal(false);
  isLoading = signal(false);
  errorMessage = signal('');
  captchaVerified = signal(false);
  captchaExpired = signal(false);
  captchaToken = signal('');

  ngOnInit(): void {
    // Initialize hCaptcha callbacks
    (window as any).onCaptchaSuccess = (token: string) => this.onCaptchaSuccess(token);
    (window as any).onCaptchaExpired = () => this.onCaptchaExpired();

    // Render hCaptcha after component loads
    setTimeout(() => {
      if (typeof hcaptcha !== 'undefined') {
        hcaptcha.render('hcaptcha', {
          sitekey: this.hCaptchaSiteKey,
          callback: 'onCaptchaSuccess',
          'expired-callback': 'onCaptchaExpired'
        });
      }
    }, 500);
  }

  onCaptchaSuccess(token: string): void {
    this.captchaToken.set(token);
    this.captchaExpired.set(false);

    // Verify with backend and get session
    this.authService.verifyCaptcha(token).subscribe({
      next: (response) => {
        if (response.success) {
          this.captchaVerified.set(true);
        } else {
          this.errorMessage.set(response.message || 'CAPTCHA verification failed');
        }
      },
      error: (error) => {
        this.errorMessage.set('CAPTCHA verification failed');
      }
    });
  }

  onCaptchaExpired(): void {
    this.captchaVerified.set(false);
    this.captchaExpired.set(true);
    this.authService.clearCaptchaSession();
  }

  onSubmit(): void {
    if (!this.username || !this.password) {
      this.errorMessage.set('Please enter username and password');
      return;
    }

    const sessionId = this.authService.captchaSession();
    if (!sessionId) {
      this.errorMessage.set('Please complete CAPTCHA verification');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.authService.login({
      username: this.username,
      password: this.password,
      sessionId
    }).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.success) {
          // Connect to SSE
          this.sseService.connect();

          // Redirect to return URL or dashboard
          const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
          this.router.navigateByUrl(returnUrl);
        } else {
          this.errorMessage.set(response.message || 'Login failed');
        }
      },
      error: (error) => {
        this.isLoading.set(false);

        // Clear form and reset captcha on any failure
        this.username = '';
        this.password = '';
        this.captchaVerified.set(false);
        this.captchaToken.set('');

        if (typeof hcaptcha !== 'undefined') {
          hcaptcha.reset();
        }

        if (error.error?.code === 'CAPTCHA_EXPIRED') {
          this.captchaExpired.set(true);
          this.errorMessage.set('CAPTCHA expired. Please verify again.');
        } else {
          this.errorMessage.set(error.error?.message || 'Login failed');
        }
      }
    });
  }
}
