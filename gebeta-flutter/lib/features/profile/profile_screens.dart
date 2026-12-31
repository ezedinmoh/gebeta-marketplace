import 'dart:convert';

import 'package:file_picker/file_picker.dart';
import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:provider/provider.dart';
import 'package:share_plus/share_plus.dart';

import '../../core/config/app_config.dart';
import '../../core/data/catalog_data.dart';
import '../../core/data/placeholder_data.dart';
import '../../core/models/models.dart';
import '../../core/services/gebeta_repository.dart';
import '../../core/state/gebeta_state.dart';
import '../../core/theme/gebeta_theme.dart';
import '../../core/theme/gebeta_tokens.dart';
import '../../core/utils/commerce.dart';
import '../../core/utils/gebeta_images.dart';
import '../../core/widgets/gebeta_image.dart';
import '../../core/widgets/gebeta_widgets.dart';
import '../../core/widgets/journey_frame.dart';
import '../../core/widgets/order_widgets.dart';

Widget _profileFrame({
  required BuildContext context,
  required String title,
  required List<Widget> children,
  VoidCallback? onBack,
}) {
  return JourneyFrame(
    title: title,
    backLabel: 'Back',
    onBack: onBack ?? () => context.canPop() ? context.pop() : context.go('/profile'),
    activeTab: 'profile',
    action: GebetaIconCircleButton(
      icon: LucideIcons.bell,
      label: 'Notifications',
      onPressed: () => context.push('/profile/manage/notifications'),
    ),
    children: children,
  );
}

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final account = context.watch<GebetaAccountState>();
    final ordersState = context.watch<GebetaOrdersState>();
    final catalog = context.watch<GebetaCatalogState>();
    final profile = ordersState.currentProfileView;
    final orders = ordersState.orders;
    final stats = profileStats(orders);
    final isGuest = !account.isSignedIn;

    final figures = [
      ('Total Orders', formatNumberWithCommas(stats.count), LucideIcons.shoppingCart),
      ('Total Spent', 'ETB ${formatNumberWithCommas(stats.spent)}', LucideIcons.creditCard),
      ('Your Rating', stats.rating > 0 ? stats.rating.toStringAsFixed(1) : '—', LucideIcons.star),
      ('Payment Methods', '${stats.methods}', LucideIcons.wallet),
    ];

    final actions = <(String, IconData, VoidCallback)>[
      ('Browse Food', LucideIcons.shoppingBag, () => context.go('/menu')),
      ('Track Order', LucideIcons.mapPin, () => context.push('/track')),
      ('My Orders', LucideIcons.receiptText, () => context.push('/profile/orders')),
      ('Spending', LucideIcons.creditCard, () => context.push('/profile/spending')),
      ('Profile Management', LucideIcons.userRound, () => context.push('/profile/manage')),
      ('Help & Support', LucideIcons.headphones, () => context.push('/profile/support')),
    ];

    return _profileFrame(
      context: context,
      title: 'Your Gebeta',
      onBack: () => context.go('/'),
      children: [
        Container(
          constraints: const BoxConstraints(minHeight: 138),
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: GebetaColors.plum,
            borderRadius: BorderRadius.circular(22),
          ),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Welcome back,\n${profile['name'] ?? 'Food lover'}!',
                      style: GebetaText.display(
                        size: 22,
                        color: GebetaColors.ivory,
                        height: 1.25,
                        letterSpacing: -0.7,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Good Food. Closer to You.',
                      style: GebetaText.body(size: 13, color: GebetaColors.plumSoft),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              ClipOval(
                child: GebetaImage(
                  src: (profile['avatar'] as String?) ?? GebetaImages.profileAvatar,
                  width: 96,
                  height: 96,
                  fit: BoxFit.cover,
                ),
              ),
            ],
          ),
        ),
        if (isGuest)
          GebetaJourneyCard(
            children: [
              Text('You are browsing as a guest', style: GebetaText.body(size: 14, weight: FontWeight.w700)),
              Text(
                'This is a sample profile with sample orders. Sign in to see your own orders and details.',
                style: GebetaText.body(size: 12.5, color: GebetaColors.mutedInk, height: 1.45),
              ),
              GebetaPrimaryButton(label: 'Sign in', onPressed: () => context.push('/login')),
            ],
          ),
        // 2x2 stats grid
        Column(
          children: [
            for (var r = 0; r < 2; r++) ...[
              Row(
                children: [
                  for (var c = 0; c < 2; c++) ...[
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: GebetaColors.paper,
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(color: GebetaColors.line),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Icon(figures[r * 2 + c].$3, size: 20, color: GebetaColors.plum),
                            const SizedBox(height: 6),
                            Text(
                              figures[r * 2 + c].$2,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: GebetaText.display(size: 20),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              figures[r * 2 + c].$1,
                              style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk),
                            ),
                          ],
                        ),
                      ),
                    ),
                    if (c == 0) const SizedBox(width: 10),
                  ],
                ],
              ),
              if (r == 0) const SizedBox(height: 10),
            ],
          ],
        ),
        _SectionTitle('Quick Actions'),
        Column(
          children: [
            for (var r = 0; r < 2; r++) ...[
              Row(
                children: [
                  for (var c = 0; c < 3; c++) ...[
                    Expanded(
                      child: InkWell(
                        borderRadius: BorderRadius.circular(18),
                        onTap: actions[r * 3 + c].$3,
                        child: Container(
                          constraints: const BoxConstraints(minHeight: 88),
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: GebetaColors.paper,
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: GebetaColors.line),
                          ),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(actions[r * 3 + c].$2, size: 24, color: GebetaColors.plum),
                              const SizedBox(height: 8),
                              Text(
                                actions[r * 3 + c].$1,
                                textAlign: TextAlign.center,
                                style: GebetaText.body(size: 11.5, weight: FontWeight.w700, height: 1.25),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    if (c < 2) const SizedBox(width: 10),
                  ],
                ],
              ),
              if (r == 0) const SizedBox(height: 10),
            ],
          ],
        ),
        _SectionTitle(
          'Recent Order',
          action: 'View All →',
          onAction: () => context.push('/profile/orders'),
        ),
        if (orders.isNotEmpty)
          ProfileOrderCard(
            order: orders.first,
            image: orders.first.items.isNotEmpty
                ? catalog.getProduct(orders.first.items.first.productId)?.image
                : null,
            onTap: () => context.push('/orders/${orders.first.id}'),
          )
        else
          GebetaJourneyCard(
            children: [
              Text('Your next favourite awaits.', style: GebetaText.body(size: 15, weight: FontWeight.w700)),
              Text('You haven’t placed an order yet.', style: GebetaText.body(size: 13, color: GebetaColors.mutedInk)),
              GebetaPrimaryButton(label: 'Browse Food', onPressed: () => context.go('/menu')),
            ],
          ),
      ],
    );
  }
}

class AccountScreen extends StatefulWidget {
  const AccountScreen({super.key});

  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends State<AccountScreen> {
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  String _msg = '';
  bool _isError = false;

  @override
  void initState() {
    super.initState();
    final acc = context.read<GebetaAccountState>();
    _nameCtrl.text = acc.name;
    _phoneCtrl.text = acc.phone;
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final acc = context.watch<GebetaAccountState>();
    if (!acc.isSignedIn) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) context.go('/login');
      });
      return const Scaffold(backgroundColor: GebetaColors.ivory);
    }

    return _profileFrame(
      context: context,
      title: 'Account',
      children: [
        const GebetaEyebrow('YOUR GEBETA'),
        GebetaPageTitle('Hello, ${acc.name.isNotEmpty ? acc.name : 'food lover'}'),
        Text(
          'Manage your customer details, bag, orders, and delivery updates.',
          style: GebetaText.body(size: 13.5, color: GebetaColors.mutedInk),
        ),
        GebetaJourneyCard(
          children: [
            Text('Signed in as ${acc.email}', style: GebetaText.body(size: 12.5, color: GebetaColors.mutedInk)),
            JourneyField(
              label: 'Full name',
              icon: LucideIcons.userRound,
              controller: _nameCtrl,
              textCapitalization: TextCapitalization.words,
            ),
            JourneyField(
              label: 'Phone number',
              icon: LucideIcons.phone,
              controller: _phoneCtrl,
              keyboardType: TextInputType.phone,
            ),
            GebetaPrimaryButton(
              label: 'Save profile',
              arrow: false,
              onPressed: () {
                if (_nameCtrl.text.trim().length < 2) {
                  setState(() {
                    _msg = 'Enter your full name.';
                    _isError = true;
                  });
                  return;
                }
                final phoneErr = validatePhone(_phoneCtrl.text);
                if (phoneErr != null) {
                  setState(() {
                    _msg = phoneErr;
                    _isError = true;
                  });
                  return;
                }
                GebetaRepository.instance.updateProfile(
                  acc.account!.id,
                  _nameCtrl.text,
                  _phoneCtrl.text,
                );
                acc.refresh();
                setState(() {
                  _msg = 'Profile saved.';
                  _isError = false;
                });
              },
            ),
            if (_msg.isNotEmpty)
              _isError ? GebetaErrorNote(_msg) : GebetaSuccessNote(_msg),
            const Divider(color: GebetaColors.line),
            _LinkListCard([
              ('My orders', 'View order history', LucideIcons.packageCheck, () => context.go('/orders')),
              ('Profile Management', 'Edit account settings', LucideIcons.userRound, () => context.push('/profile/manage')),
              ('Continue to my cart', 'Review saved items', LucideIcons.shoppingBag, () => context.go('/cart')),
            ]),
            GebetaOutlineButton(
              label: 'Sign out',
              onPressed: () async {
                await acc.signOutWithApi();
                if (!context.mounted) return;
                context.go('/profile');
              },
            ),
          ],
        ),
      ],
    );
  }
}

class ProfileManageScreen extends StatelessWidget {
  const ProfileManageScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final account = context.watch<GebetaAccountState>();
    final profile = context.watch<GebetaOrdersState>().currentProfileView;

    return _profileFrame(
      context: context,
      title: 'Profile Management',
      children: [
        Container(
          decoration: BoxDecoration(
            color: GebetaColors.paper,
            borderRadius: BorderRadius.circular(22),
            border: Border.all(color: GebetaColors.line),
          ),
          clipBehavior: Clip.antiAlias,
          child: Column(
            children: [
              GebetaImage(
                src: (profile['cover'] as String?) ?? GebetaImages.profileCover,
                height: 130,
                width: double.infinity,
                fit: BoxFit.cover,
              ),
              Transform.translate(
                offset: const Offset(0, -52),
                child: Column(
                  children: [
                    GestureDetector(
                      onTap: () => context.push('/profile/manage/cover'),
                      child: Stack(
                        children: [
                          Container(
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              border: Border.all(color: GebetaColors.paper, width: 4),
                            ),
                            child: ClipOval(
                              child: GebetaImage(
                                src: (profile['avatar'] as String?) ?? GebetaImages.profileAvatar,
                                width: 98,
                                height: 98,
                                fit: BoxFit.cover,
                              ),
                            ),
                          ),
                          Positioned(
                            right: 0,
                            bottom: 0,
                            child: Container(
                              width: 34,
                              height: 34,
                              decoration: BoxDecoration(
                                color: GebetaColors.plum,
                                shape: BoxShape.circle,
                                border: Border.all(color: GebetaColors.paper, width: 2),
                              ),
                              child: const Icon(LucideIcons.camera, size: 16, color: GebetaColors.white),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          (profile['name'] as String?) ?? 'Food lover',
                          style: GebetaText.display(size: 20),
                        ),
                        if (profile['verified'] == true) ...[
                          const SizedBox(width: 6),
                          const Icon(LucideIcons.badgeCheck, size: 18, color: GebetaColors.greenDark),
                        ],
                      ],
                    ),
                    Text((profile['phone'] as String?) ?? '', style: GebetaText.body(size: 13, color: GebetaColors.mutedInk)),
                    Text((profile['email'] as String?) ?? '', style: GebetaText.body(size: 13, color: GebetaColors.mutedInk)),
                  ],
                ),
              ),
            ],
          ),
        ),
        _LinkListCard([
          ('Change Profile Name', 'Update your display name', LucideIcons.userRound, () => context.push('/profile/manage/name')),
          ('Change Phone Number', 'Update your phone number', LucideIcons.phone, () => context.push('/profile/manage/phone')),
          ('Change Password', 'Keep your account secure', LucideIcons.lockKeyhole, () => context.push('/profile/manage/password')),
          ('Update Cover Image', 'Change your profile background', LucideIcons.image, () => context.push('/profile/manage/cover')),
          ('Privacy & Security', 'Manage your privacy settings', LucideIcons.shieldCheck, () => context.push('/profile/manage/privacy')),
          ('Notifications', 'Control your notifications', LucideIcons.bell, () => context.push('/profile/manage/notifications')),
        ]),
        GebetaOutlineButton(
          label: account.isSignedIn ? 'Log Out' : 'Sign in',
          icon: const Icon(LucideIcons.logOut, size: 19, color: GebetaColors.plum),
          onPressed: () async {
            if (account.isSignedIn) {
              await account.signOutWithApi();
              if (!context.mounted) return;
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('You are signed out.')),
              );
              context.go('/profile');
            } else {
              context.push('/login');
            }
          },
        ),
      ],
    );
  }
}

class ProfileSettingScreen extends StatefulWidget {
  const ProfileSettingScreen({super.key, required this.kind});
  final String kind;

  @override
  State<ProfileSettingScreen> createState() => _ProfileSettingScreenState();
}

class _ProfileSettingScreenState extends State<ProfileSettingScreen> {
  static const _titles = {
    'name': 'Change Profile Name',
    'phone': 'Change Phone Number',
    'password': 'Change Password',
    'cover': 'Cover & Photo',
    'privacy': 'Privacy & Security',
    'notifications': 'Notifications',
  };
  static const _strengthLabels = ['Use 8+ characters', 'Getting started', 'Fair', 'Good', 'Strong'];

  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _codeCtrl = TextEditingController();
  final _currPwCtrl = TextEditingController();
  final _newPwCtrl = TextEditingController();
  final _confPwCtrl = TextEditingController();
  final _deletePwCtrl = TextEditingController();

  bool _confirmingPhone = false;
  bool _showPw = false;
  String _cover = GebetaImages.profileCover;
  String _avatar = GebetaImages.profileAvatar;
  String _msg = '';
  String _error = '';

  @override
  void initState() {
    super.initState();
    final p = context.read<GebetaOrdersState>().currentProfileView;
    _nameCtrl.text = (p['name'] as String?) ?? '';
    _phoneCtrl.text = (p['phone'] as String?) ?? '';
    _cover = (p['cover'] as String?) ?? GebetaImages.profileCover;
    _avatar = (p['avatar'] as String?) ?? GebetaImages.profileAvatar;
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _codeCtrl.dispose();
    _currPwCtrl.dispose();
    _newPwCtrl.dispose();
    _confPwCtrl.dispose();
    _deletePwCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final acc = context.read<GebetaAccountState>();
    final ordersState = context.read<GebetaOrdersState>();
    setState(() {
      _msg = '';
      _error = '';
    });
    try {
      if (widget.kind == 'name') {
        if (_nameCtrl.text.trim().length < 2) throw Exception('Enter your full name.');
        if (acc.isSignedIn) {
          GebetaRepository.instance.updateProfile(acc.account!.id, _nameCtrl.text, acc.phone);
          acc.refresh();
        } else {
          PlaceholderData.saveProfile({'name': _nameCtrl.text.trim()});
        }
        ordersState.notifyProfileChanged();
        setState(() => _msg = acc.isSignedIn ? 'Your profile name is saved.' : 'Your changes are saved for this session.');
      } else if (widget.kind == 'phone') {
        if (!_confirmingPhone) {
          normalizedEthiopianPhone(_phoneCtrl.text);
          setState(() => _confirmingPhone = true);
          return;
        }
        if (acc.isSignedIn) {
          GebetaRepository.instance.updatePhone(acc.account!.id, _phoneCtrl.text, _codeCtrl.text);
          acc.refresh();
        } else {
          if (_codeCtrl.text != DemoCredentials.verificationCode) {
            throw Exception('Enter the six-digit confirmation code.');
          }
          PlaceholderData.saveProfile({'phone': normalizedEthiopianPhone(_phoneCtrl.text)});
        }
        ordersState.notifyProfileChanged();
        setState(() => _msg = 'Your phone number is saved.');
      } else if (widget.kind == 'password') {
        if (acc.isSignedIn) {
          if (_newPwCtrl.text.length < 8) {
            throw Exception('Use at least 8 characters for your password.');
          }
          if (_newPwCtrl.text != _confPwCtrl.text) {
            throw Exception('The two passwords do not match.');
          }
          await GebetaRepository.instance.api.changePassword(
            currentPassword: _currPwCtrl.text,
            newPassword: _newPwCtrl.text,
          );
          if (!mounted) return;
          acc.refresh();
          setState(() => _msg = 'Your password is changed.');
        } else {
          if (_newPwCtrl.text.length < 8) throw Exception('Use at least 8 characters for your password.');
          if (_newPwCtrl.text != _confPwCtrl.text) throw Exception('The two passwords do not match.');
          setState(() => _msg = 'Your password settings were checked for this session; no account password was changed.');
        }
      } else if (widget.kind == 'cover') {
        if (acc.isSignedIn) {
          GebetaRepository.instance.updateCover(acc.account!.id, _cover, avatar: _avatar);
          acc.refresh();
        } else {
          PlaceholderData.saveProfile({'cover': _cover, 'avatar': _avatar});
        }
        ordersState.notifyProfileChanged();
        setState(() => _msg = 'Your cover and photo are saved.');
      }
      HapticFeedback.mediumImpact();
    } catch (e) {
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    }
  }

  void _togglePref(String key, bool value) {
    final acc = context.read<GebetaAccountState>();
    final ordersState = context.read<GebetaOrdersState>();
    final p = ordersState.currentProfileView;
    final current = ProfilePreferences.fromJson(
      p['preferences'] is Map ? Map<String, dynamic>.from(p['preferences'] as Map) : null,
    );
    final next = current.copyWith(
      showPhone: key == 'showPhone' ? value : null,
      orderUpdates: key == 'orderUpdates' ? value : null,
      offers: key == 'offers' ? value : null,
      newStores: key == 'newStores' ? value : null,
      email: key == 'email' ? value : null,
      sms: key == 'sms' ? value : null,
    );
    if (acc.isSignedIn) {
      GebetaRepository.instance.updateProfilePreferences(acc.account!.id, next);
      acc.refresh();
    } else {
      PlaceholderData.saveProfile({'preferences': next.toJson()});
    }
    ordersState.notifyProfileChanged();
    setState(() => _msg = 'Your preferences are saved.');
  }

  Future<void> _pickImage(bool isCover) async {
    try {
      final files = await FilePicker.pickFiles(
        type: FileType.custom,
        allowedExtensions: const ['jpg', 'jpeg', 'png', 'webp'],
      );
      final file = files.isNotEmpty ? files.first : null;
      final bytes = await file?.readAsBytes();
      if (file != null && bytes != null) {
        final ext = (file.extension ?? 'jpeg').toLowerCase();
        final mime = ext == 'png'
            ? 'image/png'
            : ext == 'webp'
                ? 'image/webp'
                : 'image/jpeg';
        validateProfileImage(mime, bytes.length);
        final uri = 'data:$mime;base64,${base64Encode(bytes)}';
        setState(() {
          if (isCover) {
            _cover = uri;
          } else {
            _avatar = uri;
          }
          _error = '';
        });
      }
    } catch (e) {
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    }
  }

  void _openDeleteSheet() {
    final acc = context.read<GebetaAccountState>();
    var delError = '';
    _deletePwCtrl.clear();
    showGebetaSheet<void>(
      context: context,
      title: 'Delete your account?',
      builder: (sheetCtx) => StatefulBuilder(
        builder: (_, setSheetState) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Your account and order history on this phone will be permanently removed.',
              style: GebetaText.body(size: 13.5, color: GebetaColors.mutedInk, height: 1.45),
            ),
            const SizedBox(height: 12),
            if (acc.isSignedIn) ...[
              JourneyField(
                label: 'Current password',
                icon: LucideIcons.lockKeyhole,
                controller: _deletePwCtrl,
                obscureText: true,
              ),
              const SizedBox(height: 10),
            ],
            if (delError.isNotEmpty) ...[
              GebetaErrorNote(delError),
              const SizedBox(height: 10),
            ],
            GebetaPrimaryButton(
              label: 'Keep Account',
              arrow: false,
              onPressed: () => Navigator.of(sheetCtx).pop(),
            ),
            const SizedBox(height: 8),
            GebetaOutlineButton(
              label: 'Delete Account',
              isError: true,
              onPressed: () {
                if (!acc.isSignedIn) {
                  Navigator.of(sheetCtx).pop();
                  setState(() => _msg = 'There is no account to delete. Your profile remains available.');
                  return;
                }
                try {
                  GebetaRepository.instance.deleteAccount(acc.account!.id, _deletePwCtrl.text);
                  acc.refresh();
                  Navigator.of(sheetCtx).pop();
                  context.go('/profile');
                } catch (e) {
                  setSheetState(() => delError = e.toString().replaceFirst('Exception: ', ''));
                }
              },
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final ordersState = context.watch<GebetaOrdersState>();
    final acc = context.watch<GebetaAccountState>();
    final p = ordersState.currentProfileView;
    final prefs = ProfilePreferences.fromJson(
      p['preferences'] is Map ? Map<String, dynamic>.from(p['preferences'] as Map) : null,
    );
    final title = _titles[widget.kind];

    if (title == null) {
      return _profileFrame(
        context: context,
        title: 'Profile Management',
        children: [
          GebetaEmptyCard(
            title: 'Setting not found',
            body: 'This setting is not available.',
            action: GebetaPrimaryButton(
              label: 'Back to Profile Management',
              onPressed: () => context.go('/profile/manage'),
            ),
          ),
        ],
      );
    }

    final strength = passwordStrength(_newPwCtrl.text);
    final isForm = const ['name', 'phone', 'password', 'cover'].contains(widget.kind);

    return _profileFrame(
      context: context,
      title: title,
      children: [
        GebetaJourneyCard(
          children: [
            if (widget.kind == 'name') ...[
              Text('What should we call you?', style: GebetaText.display(size: 19)),
              Text('This name appears on your profile and orders.', style: GebetaText.body(size: 13, color: GebetaColors.mutedInk)),
              JourneyField(label: 'Full name', icon: LucideIcons.userRound, controller: _nameCtrl, textCapitalization: TextCapitalization.words),
            ],
            if (widget.kind == 'phone') ...[
              Text('Stay connected to your delivery', style: GebetaText.display(size: 19)),
              JourneyField(
                label: 'Phone number',
                icon: LucideIcons.phone,
                controller: _phoneCtrl,
                placeholder: '+251911234567',
                keyboardType: TextInputType.phone,
                onChanged: (_) => setState(() => _confirmingPhone = false),
              ),
              if (_confirmingPhone) ...[
                const GebetaDemoNotice(
                  text: 'No SMS is sent yet. Use the confirmation code ${DemoCredentials.verificationCode}.',
                ),
                JourneyField(
                  label: 'Confirmation code',
                  icon: LucideIcons.hash,
                  controller: _codeCtrl,
                  keyboardType: TextInputType.number,
                  maxLength: 6,
                ),
              ],
            ],
            if (widget.kind == 'password') ...[
              Text('Keep your account secure', style: GebetaText.display(size: 19)),
              JourneyField(label: 'Current password', icon: LucideIcons.lockKeyhole, controller: _currPwCtrl, obscureText: !_showPw),
              JourneyField(
                label: 'New password',
                icon: LucideIcons.lockKeyhole,
                controller: _newPwCtrl,
                obscureText: !_showPw,
                onChanged: (_) => setState(() {}),
              ),
              Row(
                children: List.generate(4, (i) {
                  final filled = strength >= i + 1;
                  return Expanded(
                    child: Container(
                      height: 5,
                      margin: EdgeInsets.only(right: i == 3 ? 0 : 4),
                      decoration: BoxDecoration(
                        color: filled
                            ? (strength >= 3 ? GebetaColors.greenDark : GebetaColors.orange)
                            : GebetaColors.line,
                        borderRadius: BorderRadius.circular(99),
                      ),
                    ),
                  );
                }),
              ),
              Text(_strengthLabels[strength], style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk)),
              JourneyField(label: 'Confirm new password', icon: LucideIcons.lockKeyhole, controller: _confPwCtrl, obscureText: !_showPw),
              GebetaCheckbox(
                checked: _showPw,
                onChanged: (v) => setState(() => _showPw = v),
                child: Text('Show passwords', style: GebetaText.body(size: 12.5, weight: FontWeight.w700)),
              ),
            ],
            if (widget.kind == 'cover') ...[
              Column(
                children: [
                  GebetaImage(src: _cover, height: 120, width: double.infinity, fit: BoxFit.cover, borderRadius: BorderRadius.circular(14)),
                  Transform.translate(
                    offset: const Offset(0, -44),
                    child: Container(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: GebetaColors.paper, width: 4),
                      ),
                      child: ClipOval(
                        child: GebetaImage(src: _avatar, width: 88, height: 88, fit: BoxFit.cover),
                      ),
                    ),
                  ),
                ],
              ),
              Text('Make it yours', style: GebetaText.display(size: 19)),
              Row(
                children: GebetaImages.coverPresets.map((src) {
                  final selected = _cover == src;
                  return Expanded(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 3),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(12),
                        onTap: () => setState(() => _cover = src),
                        child: Container(
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: selected ? GebetaColors.plum : GebetaColors.line,
                              width: 2,
                            ),
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: GebetaImage(src: src, height: 60, fit: BoxFit.cover),
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),
              GebetaOutlineButton(label: 'Upload cover', onPressed: () => _pickImage(true)),
              GebetaOutlineButton(label: 'Upload profile photo', onPressed: () => _pickImage(false)),
              Text('JPG, PNG or WebP, up to 1.4 MB. Pictures stay on this phone.', style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk)),
            ],
            if (widget.kind == 'notifications') ...[
              Text('Choose what you hear from us', style: GebetaText.display(size: 19)),
              Text(
                'Your choices are saved on this phone. Email, SMS and push delivery are not connected yet.',
                style: GebetaText.body(size: 13, color: GebetaColors.mutedInk),
              ),
              _PrefSwitch('Order updates', prefs.orderUpdates, (v) => _togglePref('orderUpdates', v)),
              _PrefSwitch('Offers & promotions', prefs.offers, (v) => _togglePref('offers', v)),
              _PrefSwitch('New stores', prefs.newStores, (v) => _togglePref('newStores', v)),
              _PrefSwitch('Email notifications', prefs.email, (v) => _togglePref('email', v)),
              _PrefSwitch('SMS notifications', prefs.sms, (v) => _togglePref('sms', v)),
            ],
            if (widget.kind == 'privacy') ...[
              Text('Your information, your choice', style: GebetaText.display(size: 19)),
              _PrefSwitch('Show phone to riders', prefs.showPhone, (v) => _togglePref('showPhone', v)),
              GebetaOutlineButton(
                label: 'Sign out other devices',
                onPressed: () => setState(() => _msg = 'This version keeps your account on this phone only. Signing out other devices is not connected.'),
              ),
              GebetaOutlineButton(
                label: 'Download My Data',
                onPressed: () {
                  final data = acc.isSignedIn
                      ? GebetaRepository.instance.exportAccountData(acc.account!.id)
                      : {'profile': PlaceholderData.getProfile(), 'orders': PlaceholderData.getPlaceholderOrders().map((o) => o.toJson()).toList()};
                  final json = const JsonEncoder.withIndent('  ').convert(data);
                  SharePlus.instance.share(
                    ShareParams(text: json, subject: 'gebeta-my-data.json'),
                  );
                  Clipboard.setData(ClipboardData(text: json));
                  setState(() => _msg = 'Your account data is ready. It was shared / copied so you can save it.');
                },
              ),
              GebetaOutlineButton(
                label: 'Delete Account',
                isError: true,
                onPressed: _openDeleteSheet,
              ),
              Text(
                'Deleting removes this account and its orders from this phone. It cannot be undone.',
                style: GebetaText.body(size: 12, color: GebetaColors.mutedInk),
              ),
            ],
            if (_error.isNotEmpty) GebetaErrorNote(_error),
            if (isForm)
              GebetaPrimaryButton(
                label: widget.kind == 'phone' && !_confirmingPhone ? 'Continue' : 'Save Changes',
                arrow: false,
                onPressed: _save,
              ),
            if (_msg.isNotEmpty) ...[
              GebetaSuccessNote(_msg),
              GebetaOutlineButton(
                label: 'Back to Profile Management',
                onPressed: () => context.canPop() ? context.pop() : context.go('/profile/manage'),
              ),
            ],
          ],
        ),
      ],
    );
  }
}

class _PrefSwitch extends StatelessWidget {
  const _PrefSwitch(this.label, this.value, this.onChanged);
  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.only(top: 6),
      decoration: const BoxDecoration(border: Border(top: BorderSide(color: GebetaColors.line))),
      child: Row(
        children: [
          Expanded(child: Text(label, style: GebetaText.body(size: 14, weight: FontWeight.w600))),
          Switch(
            value: value,
            activeTrackColor: GebetaColors.plum,
            activeThumbColor: GebetaColors.white,
            onChanged: onChanged,
          ),
        ],
      ),
    );
  }
}

class ProfileOrdersScreen extends StatefulWidget {
  const ProfileOrdersScreen({super.key});

  @override
  State<ProfileOrdersScreen> createState() => _ProfileOrdersScreenState();
}

class _ProfileOrdersScreenState extends State<ProfileOrdersScreen> {
  String _filter = 'all';
  final _searchCtrl = TextEditingController();

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final orders = context.watch<GebetaOrdersState>().orders;
    final catalog = context.watch<GebetaCatalogState>();
    int countFor(String f) => orders.where((o) => matchesHistoryFilter(o.status, o.riderId, f)).length;
    final q = _searchCtrl.text.trim().toLowerCase();
    final filtered = orders.where((o) {
      if (!matchesHistoryFilter(o.status, o.riderId, _filter)) return false;
      if (q.isEmpty) return true;
      return '${orderNumber(o.id)} ${o.items.map((i) => i.name).join(' ')}'.toLowerCase().contains(q);
    }).toList();

    return _profileFrame(
      context: context,
      title: 'My Orders',
      children: [
        _FilterPills(
          value: _filter,
          onChange: (v) => setState(() => _filter = v),
          options: [
            ('all', 'All (${orders.length})'),
            ('delivered', 'Delivered (${countFor('delivered')})'),
            ('preparing', 'Preparing (${countFor('preparing')})'),
            ('on-the-way', 'On the Way (${countFor('on-the-way')})'),
          ],
        ),
        JourneyField(
          label: 'Search orders',
          icon: LucideIcons.search,
          controller: _searchCtrl,
          placeholder: 'Order ID or food name',
          onChanged: (_) => setState(() {}),
        ),
        if (filtered.isEmpty)
          GebetaEmptyCard(
            title: 'No matching orders',
            body: 'Try another filter or discover your next favourite.',
            action: GebetaPrimaryButton(label: 'Browse Food', onPressed: () => context.go('/menu')),
          )
        else
          for (final order in filtered)
            ProfileOrderCard(
              order: order,
              image: order.items.isNotEmpty ? catalog.getProduct(order.items.first.productId)?.image : null,
              onTap: () => context.push('/orders/${order.id}'),
            ),
      ],
    );
  }
}

class ProfileTransactionsScreen extends StatefulWidget {
  const ProfileTransactionsScreen({super.key});

  @override
  State<ProfileTransactionsScreen> createState() => _ProfileTransactionsScreenState();
}

class _ProfileTransactionsScreenState extends State<ProfileTransactionsScreen> {
  String _filter = 'all';

  @override
  Widget build(BuildContext context) {
    final orders = context.watch<GebetaOrdersState>().orders;
    return _profileFrame(
      context: context,
      title: 'Transaction History',
      children: [
        _FilterPills(
          value: _filter,
          onChange: (v) => setState(() => _filter = v),
          options: const [
            ('all', 'All'),
            ('chapa', 'Chapa'),
            ('transfer', 'Transfer'),
            ('refunds', 'Refunds'),
          ],
        ),
        _TransactionList(orders: orders, filter: _filter),
      ],
    );
  }
}

class ProfileSpendingScreen extends StatelessWidget {
  const ProfileSpendingScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final orders = context.watch<GebetaOrdersState>().orders;
    final stats = profileStats(orders);
    return _profileFrame(
      context: context,
      title: 'Spending & Support',
      children: [
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: GebetaColors.plum,
            borderRadius: BorderRadius.circular(22),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(LucideIcons.creditCard, size: 30, color: GebetaColors.green),
              const SizedBox(height: 8),
              Text('Total Spent (ETB)', style: GebetaText.body(size: 13, color: GebetaColors.plumSoft)),
              Text(
                formatNumberWithCommas(stats.spent),
                style: GebetaText.display(size: 34, color: GebetaColors.ivory, letterSpacing: -1),
              ),
              const SizedBox(height: 6),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('This month: ${formatPrice(stats.monthSpent)}', style: GebetaText.body(size: 12.5, weight: FontWeight.w700, color: GebetaColors.ivory)),
                  Text('${stats.monthCount} paid order${stats.monthCount == 1 ? '' : 's'}', style: GebetaText.body(size: 12.5, color: GebetaColors.plumSoft)),
                ],
              ),
            ],
          ),
        ),
        Text(
          'Only orders with a verified payment count as spent. No payment provider is connected yet, so new orders stay “Payment not confirmed”.',
          style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk, height: 1.4),
        ),
        _SectionTitle(
          'Transaction History',
          action: 'View All →',
          onAction: () => context.push('/profile/transactions'),
        ),
        _TransactionList(orders: orders.take(3).toList(), filter: 'all'),
        _SectionTitle('Need Help?'),
        _LinkListCard([
          ('Contact Support', 'Get help with your order', LucideIcons.headphones, () => context.push('/profile/support')),
          ('FAQs', 'Find answers to common questions', LucideIcons.circleHelp, () => context.push('/profile/support')),
          ('Send Feedback', 'Share your suggestions', LucideIcons.messageSquare, () => context.push('/profile/feedback')),
        ]),
      ],
    );
  }
}

class ProfileSupportScreen extends StatefulWidget {
  const ProfileSupportScreen({super.key});

  @override
  State<ProfileSupportScreen> createState() => _ProfileSupportScreenState();
}

class _ProfileSupportScreenState extends State<ProfileSupportScreen> {
  int? _openIdx;

  static const _faqs = [
    ('How do I track my order?', 'Open Track Order and enter the order ID from your confirmation, or open My Orders and choose Track Live Order.'),
    ('How do I pay?', 'Choose Chapa or Direct Bank Transfer at checkout. For transfers, choose your provider and upload a JPG, PNG or PDF receipt for the store to review.'),
    ('Can I order the same meal again?', 'Open a delivered order and choose Order Again. Available items are added to your cart at current menu prices.'),
    ('What happens if an order is cancelled?', 'Check your payment details and contact the store about any refund. A cancelled order cannot resume delivery.'),
    ('How do I change my details?', 'Open Profile Management to update your name, phone, password, cover and notification choices.'),
  ];

  @override
  Widget build(BuildContext context) {
    return _profileFrame(
      context: context,
      title: 'Help & Support',
      children: [
        Column(
          children: [
            const Icon(LucideIcons.headphones, size: 42, color: GebetaColors.plum),
            const SizedBox(height: 8),
            Text('A little help, a lot of care.', style: GebetaText.display(size: 22, letterSpacing: -0.7)),
            const SizedBox(height: 4),
            Text('Find answers or share your experience.', style: GebetaText.body(size: 13.5, color: GebetaColors.mutedInk)),
          ],
        ),
        GebetaJourneyCard(
          children: [
            Text('Contact Support', style: GebetaText.body(size: 15.5, weight: FontWeight.w700)),
            Text('Quote your order ID when contacting your store.', style: GebetaText.body(size: 13, color: GebetaColors.mutedInk)),
            const GebetaDemoNotice(
              text: 'These contact details are examples and are not connected. Calls, messages and emails to them will not reach Gebeta.',
            ),
            for (final item in const [
              (LucideIcons.phone, 'Call · ${PlaceholderData.supportPhone}'),
              (LucideIcons.messageSquare, 'Telegram · ${PlaceholderData.supportTelegram}'),
              (LucideIcons.mail, 'Email · ${PlaceholderData.supportEmail}'),
            ])
              Container(
                constraints: const BoxConstraints(minHeight: 44),
                padding: const EdgeInsets.symmetric(horizontal: 12),
                decoration: BoxDecoration(
                  color: GebetaColors.search,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    Icon(item.$1, size: 19, color: GebetaColors.plum),
                    const SizedBox(width: 10),
                    Expanded(
                      child: SelectableText(item.$2, style: GebetaText.body(size: 13, weight: FontWeight.w600)),
                    ),
                  ],
                ),
              ),
            GebetaPrimaryButton(label: 'Find My Order', onPressed: () => context.push('/profile/orders')),
          ],
        ),
        _SectionTitle('Frequently Asked Questions'),
        Container(
          decoration: BoxDecoration(
            color: GebetaColors.paper,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: GebetaColors.line),
          ),
          clipBehavior: Clip.antiAlias,
          child: Column(
            children: List.generate(_faqs.length, (i) {
              final expanded = _openIdx == i;
              return Container(
                decoration: i > 0 ? const BoxDecoration(border: Border(top: BorderSide(color: GebetaColors.line))) : null,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    InkWell(
                      onTap: () => setState(() => _openIdx = expanded ? null : i),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(_faqs[i].$1, style: GebetaText.body(size: 13.5, weight: FontWeight.w700)),
                            ),
                            Icon(
                              expanded ? LucideIcons.chevronUp : LucideIcons.chevronDown,
                              size: 18,
                              color: GebetaColors.plum,
                            ),
                          ],
                        ),
                      ),
                    ),
                    if (expanded)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
                        child: Text(
                          _faqs[i].$2,
                          style: GebetaText.body(size: 13, color: GebetaColors.mutedInk, height: 1.45),
                        ),
                      ),
                  ],
                ),
              );
            }),
          ),
        ),
        GebetaOutlineButton(
          label: 'Send Feedback',
          onPressed: () => context.push('/profile/feedback'),
        ),
      ],
    );
  }
}

class ProfileFeedbackScreen extends StatefulWidget {
  const ProfileFeedbackScreen({super.key});

  @override
  State<ProfileFeedbackScreen> createState() => _ProfileFeedbackScreenState();
}

class _ProfileFeedbackScreenState extends State<ProfileFeedbackScreen> {
  static const _cats = ['Order experience', 'Delivery', 'Payment', 'App experience', 'Suggestion'];
  String _category = '';
  final _msgCtrl = TextEditingController();
  int _rating = 0;
  bool _done = false;
  String _error = '';

  @override
  void dispose() {
    _msgCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final acc = context.read<GebetaAccountState>();
    return _profileFrame(
      context: context,
      title: 'Send Feedback',
      children: [
        if (_done)
          GebetaEmptyCard(
            icon: LucideIcons.star,
            title: 'Thank you for sharing!',
            body: 'Your feedback is saved on this phone. Sending it to the Gebeta team needs a connected support service.',
            action: GebetaPrimaryButton(
              label: 'Back to Profile',
              onPressed: () => context.go('/profile'),
            ),
          )
        else
          GebetaJourneyCard(
            children: [
              Text('Help us make Gebeta better', style: GebetaText.display(size: 19)),
              Text('Category', style: GebetaText.body(size: 12.5, weight: FontWeight.w700)),
              Wrap(
                spacing: 6,
                children: _cats
                    .map((c) => GebetaChip(
                          label: c,
                          active: _category == c,
                          onTap: () => setState(() => _category = c),
                        ))
                    .toList(),
              ),
              JourneyField(
                label: 'Your feedback',
                icon: LucideIcons.messageSquare,
                controller: _msgCtrl,
                maxLines: 4,
                placeholder: 'Tell us what went well or what we can improve',
              ),
              Text('Your rating', style: GebetaText.body(size: 12.5, weight: FontWeight.w700)),
              Row(
                children: List.generate(5, (i) {
                  final star = i + 1;
                  return IconButton(
                    onPressed: () => setState(() => _rating = star),
                    icon: Icon(
                      LucideIcons.star,
                      size: 29,
                      color: star <= _rating ? GebetaColors.orange : GebetaColors.placeholder,
                    ),
                  );
                }),
              ),
              if (_error.isNotEmpty) GebetaErrorNote(_error),
              GebetaPrimaryButton(
                label: 'Submit Feedback',
                arrow: false,
                onPressed: () {
                  try {
                    if (acc.isSignedIn) {
                      GebetaRepository.instance.submitFeedback(acc.account!.id, _category, _msgCtrl.text, _rating);
                      unawaited(
                        GebetaRepository.instance.api
                            .createSupportTicket(
                              subject: _category,
                              message: _msgCtrl.text,
                            )
                            .catchError((_) => <String, dynamic>{}),
                      );
                    } else {
                      PlaceholderData.saveFeedback(_category, _msgCtrl.text, _rating);
                    }
                    HapticFeedback.mediumImpact();
                    setState(() {
                      _done = true;
                      _error = '';
                    });
                  } catch (e) {
                    setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
                  }
                },
              ),
            ],
          ),
      ],
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.title, {this.action, this.onAction});
  final String title;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(title, style: GebetaText.body(size: 16, weight: FontWeight.w700)),
        if (action != null && onAction != null)
          TextButton(
            onPressed: onAction,
            child: Text(action!, style: GebetaText.body(size: 12.5, weight: FontWeight.w700, color: GebetaColors.plum)),
          ),
      ],
    );
  }
}

class _LinkListCard extends StatelessWidget {
  const _LinkListCard(this.items);
  final List<(String, String, IconData, VoidCallback)> items;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: GebetaColors.paper,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: GebetaColors.line),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: List.generate(items.length, (i) {
          final item = items[i];
          return InkWell(
            onTap: item.$4,
            child: Container(
              constraints: const BoxConstraints(minHeight: 64),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: i > 0 ? const BoxDecoration(border: Border(top: BorderSide(color: GebetaColors.line))) : null,
              child: Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: const BoxDecoration(color: GebetaColors.plumSoft, shape: BoxShape.circle),
                    child: Icon(item.$3, size: 20, color: GebetaColors.plum),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(item.$1, style: GebetaText.body(size: 14, weight: FontWeight.w700)),
                        Text(item.$2, style: GebetaText.body(size: 12, color: GebetaColors.mutedInk)),
                      ],
                    ),
                  ),
                  const Icon(LucideIcons.chevronRight, size: 19, color: GebetaColors.mutedInk),
                ],
              ),
            ),
          );
        }),
      ),
    );
  }
}

class _FilterPills extends StatelessWidget {
  const _FilterPills({
    required this.value,
    required this.onChange,
    required this.options,
  });

  final String value;
  final ValueChanged<String> onChange;
  final List<(String, String)> options;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: GebetaColors.paper,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: GebetaColors.line),
      ),
      child: Wrap(
        spacing: 2,
        runSpacing: 2,
        children: options.map((opt) {
          final active = opt.$1 == value;
          return InkWell(
            borderRadius: BorderRadius.circular(999),
            onTap: () => onChange(opt.$1),
            child: Container(
              constraints: const BoxConstraints(minHeight: 40),
              padding: const EdgeInsets.symmetric(horizontal: 12),
              decoration: BoxDecoration(
                color: active ? GebetaColors.plum : Colors.transparent,
                borderRadius: BorderRadius.circular(999),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(
                    opt.$2,
                    style: GebetaText.body(
                      size: 11.5,
                      weight: FontWeight.w700,
                      color: active ? GebetaColors.ivory : GebetaColors.mutedInk,
                    ),
                  ),
                ],
              ),
            ),
          );
        }).toList(),
      ),
    );
  }
}

class _TransactionList extends StatelessWidget {
  const _TransactionList({required this.orders, required this.filter});
  final List<Order> orders;
  final String filter;

  @override
  Widget build(BuildContext context) {
    final txs = PlaceholderData.placeholderTransactions(orders).where((t) {
      if (filter == 'refunds') return t.refund;
      if (filter == 'chapa') return t.method == 'Chapa';
      if (filter == 'transfer') return t.method == 'Direct Bank Transfer';
      return true;
    }).toList();

    if (txs.isEmpty) {
      return Text('No transactions to show.', style: GebetaText.body(size: 13, color: GebetaColors.mutedInk));
    }

    return Container(
      decoration: BoxDecoration(
        color: GebetaColors.paper,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: GebetaColors.line),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: List.generate(txs.length, (i) {
          final t = txs[i];
          final order = orders.cast<Order?>().firstWhere((o) => o!.id == t.orderId, orElse: () => null);
          final status = t.refund
              ? 'Refund recorded'
              : (order?.checkout?.paymentStatus == 'PAID' ? 'Paid' : 'Payment not confirmed');
          final amount = '${t.refund ? '+' : '−'}${formatPrice(t.amount)}';
          return InkWell(
            onTap: () => context.push('/orders/${t.orderId}'),
            child: Container(
              constraints: const BoxConstraints(minHeight: 64),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: i > 0 ? const BoxDecoration(border: Border(top: BorderSide(color: GebetaColors.line))) : null,
              child: Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: const BoxDecoration(color: GebetaColors.plumSoft, shape: BoxShape.circle),
                    child: const Icon(LucideIcons.creditCard, size: 19, color: GebetaColors.plum),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(t.refund ? 'Refund' : t.method, style: GebetaText.body(size: 13.5, weight: FontWeight.w700)),
                        Text(
                          '${orderNumber(t.orderId)} · ${formatOrderDate(t.date)}',
                          style: GebetaText.body(size: 11, color: GebetaColors.mutedInk),
                        ),
                        Text(status, style: GebetaText.body(size: 11, color: GebetaColors.mutedInk)),
                      ],
                    ),
                  ),
                  Text(
                    amount,
                    style: GebetaText.body(
                      size: 13.5,
                      weight: FontWeight.w700,
                      color: t.refund ? GebetaColors.greenDark : GebetaColors.ink,
                    ),
                  ),
                ],
              ),
            ),
          );
        }),
      ),
    );
  }
}
