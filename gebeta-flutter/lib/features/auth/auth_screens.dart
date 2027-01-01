import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';

import '../../core/config/app_config.dart';
import '../../core/services/gebeta_repository.dart';
import '../../core/storage/app_storage.dart';
import '../../core/state/gebeta_state.dart';
import '../../core/theme/gebeta_theme.dart';
import '../../core/theme/gebeta_tokens.dart';
import '../../core/utils/commerce.dart';
import '../../core/widgets/gebeta_image.dart';
import '../../core/widgets/gebeta_logo.dart';
import '../../core/widgets/gebeta_widgets.dart';
import 'auth_shared.dart';
import 'google_auth_button.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _remember = false;
  bool _busy = false;
  String? _emailErr;
  String? _passErr;
  String? _msg;
  bool _isError = false;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final eErr = validateEmail(_email.text);
    final pErr = _password.text.isEmpty ? 'Enter your password.' : null;
    if (eErr != null || pErr != null) {
      setState(() {
        _emailErr = eErr;
        _passErr = pErr;
      });
      return;
    }
    setState(() {
      _busy = true;
      _emailErr = null;
      _passErr = null;
      _msg = null;
    });
    try {
      await context.read<GebetaAccountState>().loginWithApi(_email.text, _password.text);
      if (!mounted) return;
      context.read<GebetaPreferencesState>().update(onboardingComplete: true);
      context.go('/');
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _msg = e.toString().replaceFirst('Exception: ', '');
        _isError = true;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final needsVerify = _msg != null && _msg!.contains('verify your email');
    return AuthLayout(
      title: 'Welcome Back',
      subtitle: const AuthSubtitle('Sign in to pick up your orders, favourites and saved details.'),
      onBack: () => context.go('/welcome'),
      backLabel: 'Back to welcome',
      children: [
        AuthField(
          label: 'Email Address',
          icon: LucideIcons.mail,
          controller: _email,
          keyboardType: TextInputType.emailAddress,
          placeholder: 'you@example.com',
          error: _emailErr,
          textInputAction: TextInputAction.next,
        ),
        const SizedBox(height: 14),
        AuthPasswordField(
          label: 'Password',
          controller: _password,
          placeholder: 'Your password',
          error: _passErr,
          textInputAction: TextInputAction.go,
          onSubmitted: (_) => _submit(),
        ),
        const SizedBox(height: 4),
        Row(
          children: [
            Expanded(
              child: GebetaCheckbox(
                checked: _remember,
                onChanged: (v) => setState(() => _remember = v),
                child: Text(
                  'Remember me',
                  style: GebetaText.body(size: 12, weight: FontWeight.w700, color: GebetaColors.plum),
                ),
              ),
            ),
            TextButton(
              onPressed: () => context.push('/forgot-password'),
              child: Text(
                'Forgot Password?',
                style: GebetaText.body(size: 12, weight: FontWeight.w700, color: GebetaColors.plum),
              ),
            ),
          ],
        ),
        if (needsVerify)
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: () => context.push('/verify-email?email=${Uri.encodeComponent(_email.text)}'),
              child: Text(
                'Verify email',
                style: GebetaText.body(
                  size: 12,
                  weight: FontWeight.w700,
                  color: GebetaColors.plum,
                  decoration: TextDecoration.underline,
                ),
              ),
            ),
          ),
        if (_msg != null) ...[
          const SizedBox(height: 8),
          AuthStatusMessage(text: _msg, isError: _isError),
        ],
        const SizedBox(height: 12),
        GebetaPrimaryButton(label: 'Log In', busy: _busy, onPressed: _submit),
        GoogleAuthButton(
          disabled: _busy,
          onSuccess: (_) async {
            context.read<GebetaAccountState>().refresh();
            if (mounted) context.go('/');
          },
          onError: (err) {
            setState(() {
              _msg = err;
              _isError = true;
            });
          },
        ),
        const SizedBox(height: 14),
        const GebetaDemoNotice(
          text: 'Accounts are saved on this phone only. Tap a ready-made account to fill it in:\nCustomer',
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          children: DemoCredentials.accounts.map((acc) {
            return InkWell(
              borderRadius: BorderRadius.circular(999),
              onTap: () {
                setState(() {
                  _email.text = acc.email;
                  _password.text = DemoCredentials.seedPassword;
                  _emailErr = null;
                  _passErr = null;
                  _msg = null;
                });
              },
              child: Container(
                constraints: const BoxConstraints(minHeight: 44),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                decoration: BoxDecoration(
                  color: GebetaColors.paper,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: GebetaColors.line),
                ),
                child: Text(
                  acc.role,
                  style: GebetaText.body(size: 12, weight: FontWeight.w700, color: GebetaColors.plum),
                ),
              ),
            );
          }).toList(),
        ),
        AuthSwitchLine(
          text: 'Don’t have an account?',
          action: 'Create Account',
          onPressed: () => context.push('/create-account'),
        ),
        const AuthPrivacyNote('Your details are kept private.'),
        const AuthSkipForNow(),
      ],
    );
  }
}

class CreateAccountScreen extends StatefulWidget {
  const CreateAccountScreen({super.key});

  @override
  State<CreateAccountScreen> createState() => _CreateAccountScreenState();
}

class _CreateAccountScreenState extends State<CreateAccountScreen> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _terms = false;
  bool _busy = false;
  Map<String, String> _errors = {};
  String? _msg;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _phone.dispose();
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  void _clearError(String key) {
    if (_errors.containsKey(key)) {
      setState(() => _errors = {..._errors}..remove(key));
    }
  }

  Future<void> _submit() async {
    final errs = <String, String>{};
    if (_name.text.trim().length < 2) errs['name'] = 'Enter your full name.';
    final eErr = validateEmail(_email.text);
    if (eErr != null) errs['email'] = eErr;
    final phErr = validatePhone(_phone.text);
    if (phErr != null) errs['phone'] = phErr;
    final pwErr = validatePassword(_password.text);
    if (pwErr != null) errs['password'] = pwErr;
    if (_confirm.text.isEmpty) {
      errs['confirm'] = 'Confirm your password.';
    } else if (_password.text != _confirm.text) {
      errs['confirm'] = 'The two passwords do not match.';
    }
    if (!_terms) errs['terms'] = 'Please accept the Terms and Privacy Policy.';

    if (errs.isNotEmpty) {
      setState(() => _errors = errs);
      return;
    }
    setState(() {
      _busy = true;
      _msg = null;
    });
    try {
      await context.read<GebetaAccountState>().registerWithApi(
            fullName: _name.text,
            email: _email.text,
            phone: _phone.text,
            password: _password.text,
          );
      if (!mounted) return;
      setState(() => _busy = false);
      context.push('/verify-email?email=${Uri.encodeComponent(_email.text.trim())}');
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _msg = e.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final lenOk = _password.text.length >= 8;
    final matchOk = _confirm.text.isNotEmpty && _password.text == _confirm.text;

    return AuthLayout(
      title: 'Create Account',
      subtitle: const AuthSubtitle('Save your favourites, follow every delivery and pick up where you left off.'),
      onBack: () => context.canPop() ? context.pop() : context.go('/login'),
      backLabel: 'Back to login',
      children: [
        AuthField(
          label: 'Full Name',
          icon: LucideIcons.userRound,
          controller: _name,
          textCapitalization: TextCapitalization.words,
          placeholder: 'Your full name',
          error: _errors['name'],
          onChanged: (_) => _clearError('name'),
        ),
        const SizedBox(height: 14),
        AuthField(
          label: 'Email Address',
          icon: LucideIcons.mail,
          controller: _email,
          keyboardType: TextInputType.emailAddress,
          placeholder: 'you@example.com',
          error: _errors['email'],
          onChanged: (_) => _clearError('email'),
        ),
        const SizedBox(height: 14),
        AuthField(
          label: 'Phone Number',
          icon: LucideIcons.phone,
          controller: _phone,
          keyboardType: TextInputType.phone,
          placeholder: '+251 911 234 567',
          error: _errors['phone'],
          onChanged: (_) => _clearError('phone'),
        ),
        const SizedBox(height: 14),
        AuthPasswordField(
          label: 'Password',
          controller: _password,
          placeholder: 'At least 8 characters',
          error: _errors['password'],
          onChanged: (_) {
            _clearError('password');
            setState(() {});
          },
        ),
        const SizedBox(height: 14),
        AuthPasswordField(
          label: 'Confirm Password',
          controller: _confirm,
          placeholder: 'Repeat your password',
          error: _errors['confirm'],
          onChanged: (_) {
            _clearError('confirm');
            setState(() {});
          },
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 16,
          runSpacing: 8,
          children: [
            _Req(met: lenOk, text: 'At least 8 characters'),
            _Req(met: matchOk, text: 'Passwords match'),
          ],
        ),
        const SizedBox(height: 8),
        GebetaCheckbox(
          checked: _terms,
          onChanged: (v) {
            setState(() => _terms = v);
            _clearError('terms');
          },
          child: Wrap(
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text('I agree to Gebeta’s ', style: GebetaText.body(size: 11, color: GebetaColors.mutedInk)),
              GestureDetector(
                onTap: () => context.push('/terms'),
                child: Text('Terms', style: GebetaText.body(size: 11, weight: FontWeight.w700, color: GebetaColors.plum)),
              ),
              Text(' and ', style: GebetaText.body(size: 11, color: GebetaColors.mutedInk)),
              GestureDetector(
                onTap: () => context.push('/privacy'),
                child: Text('Privacy Policy', style: GebetaText.body(size: 11, weight: FontWeight.w700, color: GebetaColors.plum)),
              ),
              Text('.', style: GebetaText.body(size: 11, color: GebetaColors.mutedInk)),
            ],
          ),
        ),
        if (_errors['terms'] != null)
          Text(
            _errors['terms']!,
            style: GebetaText.body(size: 11, weight: FontWeight.w600, color: const Color(0xFFA51F3B)),
          ),
        if (_msg != null) ...[
          const SizedBox(height: 10),
          AuthStatusMessage(text: _msg, isError: true),
        ],
        const SizedBox(height: 14),
        GebetaPrimaryButton(label: 'Create Account', busy: _busy, onPressed: _submit),
        GoogleAuthButton(
          label: 'Sign up with Google',
          disabled: _busy,
          onSuccess: (_) async {
            context.read<GebetaAccountState>().refresh();
            if (mounted) context.go('/');
          },
          onError: (err) {
            setState(() => _msg = err);
          },
        ),
        AuthSwitchLine(
          text: 'Already have an account?',
          action: 'Log In',
          onPressed: () => context.go('/login'),
        ),
        const AuthPrivacyNote('Your details are kept private.'),
        const AuthSkipForNow(),
      ],
    );
  }
}

class _Req extends StatelessWidget {
  const _Req({required this.met, required this.text});
  final bool met;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 15,
          height: 15,
          decoration: BoxDecoration(
            color: met ? const Color(0xFFDDEFD2) : const Color(0xFFE9E2E8),
            shape: BoxShape.circle,
          ),
          child: Icon(
            LucideIcons.check,
            size: 10,
            color: met ? GebetaColors.greenDark : GebetaColors.mutedInk,
          ),
        ),
        const SizedBox(width: 4),
        Text(
          text,
          style: GebetaText.body(
            size: 10.5,
            weight: FontWeight.w600,
            color: met ? const Color(0xFF4D7D2E) : const Color(0xFF918692),
          ),
        ),
      ],
    );
  }
}

class VerifyEmailScreen extends StatefulWidget {
  const VerifyEmailScreen({super.key, this.initialEmail = ''});

  final String initialEmail;

  @override
  State<VerifyEmailScreen> createState() => _VerifyEmailScreenState();
}

class _VerifyEmailScreenState extends State<VerifyEmailScreen> with ResendCountdownMixin {
  late final TextEditingController _email;
  String _code = '';
  bool _busy = false;
  String? _msg;
  bool _isError = false;

  @override
  void initState() {
    super.initState();
    _email = TextEditingController(text: widget.initialEmail);
    startResendCountdown();
  }

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _verify() async {
    if (validateEmail(_email.text) != null) {
      setState(() {
        _msg = 'Enter the email address you used to create your account.';
        _isError = true;
      });
      return;
    }
    if (!RegExp(r'^\d{6}$').hasMatch(_code)) {
      setState(() {
        _msg = 'Enter the complete six-digit verification code.';
        _isError = true;
      });
      return;
    }
    setState(() {
      _busy = true;
      _msg = null;
    });
    try {
      await context.read<GebetaAccountState>().verifyEmailWithApi(_email.text.trim(), _code);
      if (!mounted) return;
      context.read<GebetaPreferencesState>().update(onboardingComplete: true);
      context.go('/account-created');
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _msg = e.toString().replaceFirst('Exception: ', '');
        _isError = true;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthLayout(
      title: 'Verify Your Email',
      subtitle: Column(
        children: [
          const AuthSubtitle('Enter the six-digit verification code for'),
          Text(
            _email.text.isNotEmpty ? _email.text : 'your email address',
            textAlign: TextAlign.center,
            style: GebetaText.body(size: 13, weight: FontWeight.w700, color: GebetaColors.plum),
          ),
        ],
      ),
      onBack: () => context.canPop() ? context.pop() : context.go('/create-account'),
      children: [
        const Center(
          child: GebetaImage(
            src: '/assets/email-verification.webp',
            width: 170,
            height: 126,
            semanticLabel: 'An envelope with a green verification check',
          ),
        ),
        const SizedBox(height: 10),
        if (widget.initialEmail.isEmpty) ...[
          AuthField(
            label: 'Account Email',
            icon: LucideIcons.mail,
            controller: _email,
            keyboardType: TextInputType.emailAddress,
            placeholder: 'you@example.com',
          ),
          const SizedBox(height: 14),
        ],
        const GebetaDemoNotice(
          text: 'No email is sent yet. Use the code ${DemoCredentials.verificationCode} to verify.',
        ),
        const SizedBox(height: 14),
        AuthCodeEntry(
          label: 'Six-digit verification code',
          code: _code,
          onChanged: (v) => setState(() => _code = v),
          disabled: _busy,
        ),
        if (_msg != null) ...[
          const SizedBox(height: 14),
          AuthStatusMessage(text: _msg, isError: _isError),
        ],
        const SizedBox(height: 14),
        GebetaPrimaryButton(label: 'Continue', busy: _busy, onPressed: _verify),
        AuthSwitchLine(
          text: 'Need the code again?',
          action: 'Resend code${resendSeconds > 0 ? ' (${resendSeconds}s)' : ''}',
          disabled: resendSeconds > 0 || _busy,
          onPressed: () async {
            final email = _email.text.trim();
            final err = validateEmail(email);
            if (err != null) {
              setState(() {
                _msg = err;
                _isError = true;
              });
              return;
            }
            setState(() {
              _busy = true;
              _msg = null;
            });
            try {
              await GebetaRepository.instance.api.resendVerification(email);
              if (!mounted) return;
              startResendCountdown();
              setState(() {
                _busy = false;
                _msg = 'If an unverified account exists, a new verification code has been sent.';
                _isError = false;
              });
            } catch (e) {
              if (!mounted) return;
              setState(() {
                _busy = false;
                _msg = e.toString().replaceFirst('Exception: ', '');
                _isError = true;
              });
            }
          },
        ),
      ],
    );
  }
}

class AccountCreatedScreen extends StatelessWidget {
  const AccountCreatedScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final pad = MediaQuery.paddingOf(context);
    return Scaffold(
      backgroundColor: GebetaColors.ivory,
      body: Stack(
        children: [
          Positioned(
            top: -110,
            right: -90,
            child: Container(
              width: 290,
              height: 290,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: GebetaColors.orange.withValues(alpha: 0.10),
              ),
            ),
          ),
          Positioned(
            bottom: -120,
            left: -80,
            child: Container(
              width: 280,
              height: 280,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: GebetaColors.plum.withValues(alpha: 0.08),
              ),
            ),
          ),
          Center(
            child: Padding(
              padding: EdgeInsets.fromLTRB(30, pad.top + 14, 30, (pad.bottom + 20).clamp(28.0, 56.0)),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const RidingSymbol(size: 82),
                  const GebetaImage(
                    src: '/assets/account-success.webp',
                    width: 300,
                    height: 230,
                    semanticLabel: 'A green success check with leaves and confetti',
                  ),
                  Text(
                    'WELCOME TO GEBETA',
                    style: GebetaText.body(
                      size: 10,
                      weight: FontWeight.w800,
                      color: GebetaColors.plum,
                      letterSpacing: 1.8,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Success!',
                    style: GebetaText.display(
                      size: 36,
                      weight: FontWeight.w800,
                      color: GebetaColors.ink,
                      letterSpacing: -1.2,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'Your account has been created.\nGood food is closer than ever.',
                    textAlign: TextAlign.center,
                    style: GebetaText.body(size: 14, color: GebetaColors.mutedInk, height: 1.6),
                  ),
                  const SizedBox(height: 28),
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 220),
                    child: GebetaPrimaryButton(
                      label: 'Get Started',
                      onPressed: () {
                        context.read<GebetaPreferencesState>().update(onboardingComplete: true);
                        context.go('/');
                      },
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> with ResendCountdownMixin {
  String _method = 'email';
  bool _codeStep = false;
  final _email = TextEditingController();
  final _phone = TextEditingController();
  String _code = '';
  bool _busy = false;
  String? _msg;
  bool _isError = false;

  @override
  void dispose() {
    _email.dispose();
    _phone.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final target = _method == 'email' ? _email.text : _phone.text;
    final err = _method == 'email' ? validateEmail(target) : validatePhone(target);
    if (err != null) {
      setState(() {
        _msg = err;
        _isError = true;
      });
      return;
    }
    setState(() {
      _busy = true;
      _msg = null;
    });
    try {
      final normalized = target.trim().toLowerCase();
      await GebetaRepository.instance.api.forgotPassword(normalized);
      AppStorage.instance.writeJson(
        AppConfig.storageRecoveryKey,
        {'email': normalized, 'verified': false},
        session: true,
      );
      if (!mounted) return;
      startResendCountdown();
      setState(() {
        _busy = false;
        _codeStep = true;
        _msg = 'If an eligible account exists, a six-digit reset code has been sent.';
        _isError = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _msg = e.toString().replaceFirst('Exception: ', '');
        _isError = true;
      });
    }
  }

  Future<void> _verify() async {
    if (!RegExp(r'^\d{6}$').hasMatch(_code)) {
      setState(() {
        _msg = 'Enter the complete six-digit verification code.';
        _isError = true;
      });
      return;
    }
    setState(() => _busy = true);
    try {
      final challenge = AppStorage.instance.readJson(AppConfig.storageRecoveryKey, session: true);
      if (challenge is! Map || challenge['email'] is! String) {
        throw Exception('Start recovery with your account email first.');
      }
      AppStorage.instance.writeJson(
        AppConfig.storageRecoveryKey,
        {'email': challenge['email'], 'code': _code.trim(), 'verified': true},
        session: true,
      );
      if (!mounted) return;
      context.go('/reset-password');
    } catch (e) {
      setState(() {
        _busy = false;
        _msg = e.toString().replaceFirst('Exception: ', '');
        _isError = true;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    void back() => context.canPop() ? context.pop() : context.go('/login');

    if (_codeStep) {
      return AuthLayout(
        title: 'Verify Recovery',
        subtitle: Column(
          children: [
            const AuthSubtitle('Enter the six-digit recovery code for'),
            Text(
              _method == 'email' ? _email.text : _phone.text,
              style: GebetaText.body(size: 13, weight: FontWeight.w700, color: GebetaColors.plum),
            ),
          ],
        ),
        onBack: back,
        children: [
          const Center(
            child: GebetaImage(src: '/assets/email-verification.webp', width: 170, height: 126),
          ),
          const SizedBox(height: 10),
          const GebetaDemoNotice(
            text: 'No email or SMS is sent yet. Use the code ${DemoCredentials.verificationCode} to continue.',
          ),
          const SizedBox(height: 14),
          AuthCodeEntry(
            label: 'Six-digit recovery code',
            code: _code,
            onChanged: (v) => setState(() => _code = v),
            disabled: _busy,
          ),
          if (_msg != null) ...[
            const SizedBox(height: 14),
            AuthStatusMessage(text: _msg, isError: _isError),
          ],
          const SizedBox(height: 14),
          GebetaPrimaryButton(label: 'Verify & Continue', busy: _busy, onPressed: _verify),
          AuthSwitchLine(
            text: 'Need the code again?',
            action: 'Resend code${resendSeconds > 0 ? ' (${resendSeconds}s)' : ''}',
            disabled: resendSeconds > 0 || _busy,
            onPressed: () {
              startResendCountdown();
              setState(() {
                _msg = 'Your recovery code is ready to use.';
                _isError = false;
              });
            },
          ),
          Center(
            child: TextButton(
              onPressed: () => setState(() {
                _codeStep = false;
                _code = '';
                _msg = null;
              }),
              child: Text(
                'Change recovery details',
                style: GebetaText.body(size: 13, weight: FontWeight.w700, color: GebetaColors.plum),
              ),
            ),
          ),
        ],
      );
    }

    return AuthLayout(
      title: 'Forgot Password?',
      subtitle: const AuthSubtitle('Choose how you want to recover your account.'),
      onBack: back,
      children: [
        for (final opt in const ['email', 'phone']) ...[
          InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () => setState(() {
              _method = opt;
              _msg = null;
            }),
            child: Container(
              constraints: const BoxConstraints(minHeight: 74),
              padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 13),
              decoration: BoxDecoration(
                color: _method == opt ? const Color(0xFFF6F0F7) : GebetaColors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: _method == opt ? GebetaColors.plum : const Color(0xFFE5DCE4),
                  width: 1.5,
                ),
              ),
              child: Row(
                children: [
                  Container(
                    width: 42,
                    height: 42,
                    decoration: BoxDecoration(
                      color: const Color(0xFFEEE5F0),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(
                      opt == 'email' ? LucideIcons.mail : LucideIcons.phone,
                      size: 21,
                      color: GebetaColors.plum,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          opt == 'email' ? 'Email' : 'Phone Number',
                          style: GebetaText.body(size: 13, weight: FontWeight.w700),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Use your account $opt',
                          style: GebetaText.body(size: 11, color: const Color(0xFF857A88)),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    width: 19,
                    height: 19,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: GebetaColors.white,
                      border: Border.all(
                        color: _method == opt ? GebetaColors.plum : GebetaColors.authRadioBorder,
                        width: _method == opt ? 5 : 1.5,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 11),
        ],
        const SizedBox(height: 3),
        if (_method == 'email')
          AuthField(
            label: 'Email Address',
            icon: LucideIcons.mail,
            controller: _email,
            keyboardType: TextInputType.emailAddress,
            placeholder: 'you@example.com',
          )
        else
          AuthField(
            label: 'Phone Number',
            icon: LucideIcons.phone,
            controller: _phone,
            keyboardType: TextInputType.phone,
            placeholder: '+251 911 234 567',
          ),
        if (_msg != null) ...[
          const SizedBox(height: 12),
          AuthStatusMessage(text: _msg, isError: _isError),
        ],
        const SizedBox(height: 14),
        GebetaPrimaryButton(label: 'Continue', busy: _busy, onPressed: _submit),
        const AuthPrivacyNote('Your recovery details are used only to find your account.'),
      ],
    );
  }
}

class ResetPasswordScreen extends StatefulWidget {
  const ResetPasswordScreen({super.key});

  @override
  State<ResetPasswordScreen> createState() => _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends State<ResetPasswordScreen> {
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  late final bool _allowed;
  bool _complete = false;
  bool _busy = false;
  String? _msg;
  bool _isError = false;

  @override
  void initState() {
    super.initState();
    _allowed = GebetaRepository.instance.getRecoveryChallenge()?['verified'] == true;
    if (!_allowed) {
      _msg = 'Verify your account with the recovery code first.';
      _isError = true;
    }
  }

  @override
  void dispose() {
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_allowed) {
      setState(() {
        _msg = 'Verify the recovery code before choosing a password.';
        _isError = true;
      });
      return;
    }
    final err = validatePassword(_password.text);
    if (err != null) {
      setState(() {
        _msg = err;
        _isError = true;
      });
      return;
    }
    if (_password.text != _confirm.text) {
      setState(() {
        _msg = 'The two passwords do not match.';
        _isError = true;
      });
      return;
    }
    setState(() => _busy = true);
    try {
      final challenge = AppStorage.instance.readJson(AppConfig.storageRecoveryKey, session: true);
      if (challenge is! Map || challenge['email'] is! String || challenge['code'] is! String) {
        throw Exception('Verify the recovery code before choosing a password.');
      }
      await GebetaRepository.instance.api.resetPassword(
        email: challenge['email'] as String,
        code: challenge['code'] as String,
        newPassword: _password.text,
      );
      AppStorage.instance.remove(AppConfig.storageRecoveryKey, session: true);
      await GebetaRepository.instance.signOutWithApi();
      if (!mounted) return;
      context.read<GebetaAccountState>().refresh();
      setState(() {
        _busy = false;
        _complete = true;
        _msg = 'Your password has been updated. You can now log in with it.';
        _isError = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _msg = e.toString().replaceFirst('Exception: ', '');
        _isError = true;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthLayout(
      title: _complete ? 'Password Updated' : 'Set a New Password',
      subtitle: AuthSubtitle(
        _complete ? 'Your account is ready to use again.' : 'Choose a new password for your account.',
      ),
      onBack: () => context.go('/login'),
      children: _complete
          ? [
              Center(
                child: Container(
                  width: 74,
                  height: 74,
                  decoration: const BoxDecoration(
                    color: GebetaColors.green,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(LucideIcons.check, size: 36, color: GebetaColors.white),
                ),
              ),
              const SizedBox(height: 18),
              AuthStatusMessage(text: _msg),
              const SizedBox(height: 18),
              GebetaPrimaryButton(
                label: 'Continue to Log In',
                onPressed: () => context.go('/login'),
              ),
            ]
          : [
              AuthPasswordField(
                label: 'New Password',
                controller: _password,
                placeholder: 'At least 8 characters',
                enabled: _allowed,
              ),
              const SizedBox(height: 14),
              AuthPasswordField(
                label: 'Confirm New Password',
                controller: _confirm,
                placeholder: 'Repeat your new password',
                enabled: _allowed,
              ),
              if (_msg != null) ...[
                const SizedBox(height: 14),
                AuthStatusMessage(text: _msg, isError: _isError),
              ],
              const SizedBox(height: 14),
              GebetaPrimaryButton(label: 'Update Password', busy: _busy, onPressed: _submit),
              if (!_allowed)
                Center(
                  child: TextButton(
                    onPressed: () => context.go('/forgot-password'),
                    child: Text(
                      'Start account recovery',
                      style: GebetaText.body(
                        size: 12,
                        weight: FontWeight.w700,
                        color: GebetaColors.plum,
                        decoration: TextDecoration.underline,
                      ),
                    ),
                  ),
                ),
            ],
    );
  }
}

class AuthCallbackScreen extends StatelessWidget {
  const AuthCallbackScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: GebetaColors.ivory,
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(30),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 380),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const GebetaSymbol(size: 82),
                  const SizedBox(height: 24),
                  Text(
                    'Sign-in unavailable',
                    textAlign: TextAlign.center,
                    style: GebetaText.display(size: 29, letterSpacing: -1),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'This sign-in method isn’t available. Return to log in with your email and password.',
                    textAlign: TextAlign.center,
                    style: GebetaText.body(size: 14, color: GebetaColors.mutedInk, height: 1.55),
                  ),
                  const SizedBox(height: 24),
                  GebetaPrimaryButton(
                    label: 'Back to Log In',
                    onPressed: () => context.go('/login'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
