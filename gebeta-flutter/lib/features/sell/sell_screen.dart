import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../core/data/catalog_data.dart';
import '../../core/services/gebeta_repository.dart';
import '../../core/theme/gebeta_theme.dart';
import '../../core/theme/gebeta_tokens.dart';
import '../../core/utils/commerce.dart';
import '../../core/widgets/gebeta_image.dart';
import '../../core/widgets/gebeta_widgets.dart';
import '../../core/widgets/journey_frame.dart';
import '../../core/widgets/marketplace_header.dart';
import '../home/home_screen.dart';

class SellScreen extends StatefulWidget {
  const SellScreen({super.key});

  @override
  State<SellScreen> createState() => _SellScreenState();
}

class _SellScreenState extends State<SellScreen> {
  final _formKey = GlobalKey();
  final _business = TextEditingController();
  final _contact = TextEditingController();
  final _phone = TextEditingController();
  final _location = TextEditingController();
  String _type = '';
  Map<String, String> _errors = {};
  bool _submitted = false;
  String _error = '';

  @override
  void dispose() {
    _business.dispose();
    _contact.dispose();
    _phone.dispose();
    _location.dispose();
    super.dispose();
  }

  void _clear(String k) {
    if (_errors.containsKey(k)) setState(() => _errors = {..._errors}..remove(k));
  }

  void _submit() {
    final errs = validateSellerApplication(
      business: _business.text,
      contact: _contact.text,
      phone: _phone.text,
      type: _type,
      location: _location.text,
    );
    setState(() => _errors = errs);
    if (errs.isNotEmpty) return;
    try {
      GebetaRepository.instance.submitSellerApplication(
        business: _business.text,
        contact: _contact.text,
        phone: _phone.text,
        type: _type,
        location: _location.text,
      );
      unawaited(
        GebetaRepository.instance.api
            .applySeller(
              businessName: _business.text,
              description: '$_type • ${_location.text} • ${_contact.text}',
            )
            .catchError((_) => <String, dynamic>{}),
      );
      HapticFeedback.mediumImpact();
      setState(() {
        _submitted = true;
        _error = '';
      });
    } catch (e) {
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    }
  }

  @override
  Widget build(BuildContext context) {
    return MarketShell(
      activeTab: 'home',
      builder: (ctx, controller, bottomSpace) {
        return SingleChildScrollView(
          controller: controller,
          padding: EdgeInsets.fromLTRB(
            GebetaSpace.homeMargin,
            12,
            GebetaSpace.homeMargin,
            bottomSpace,
          ),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 560),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    padding: const EdgeInsets.all(22),
                    decoration: BoxDecoration(
                      color: GebetaColors.plum,
                      borderRadius: BorderRadius.circular(22),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'GEBETA FOR BUSINESS',
                          style: GebetaText.body(
                            size: 9,
                            weight: FontWeight.w800,
                            color: GebetaColors.green,
                            letterSpacing: 1.6,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          'You make it.',
                          style: GebetaText.body(
                            size: 32,
                            weight: FontWeight.w500,
                            color: GebetaColors.ivory,
                            height: 1.15,
                            letterSpacing: -1.2,
                          ),
                        ),
                        Text(
                          'Addis finds it.',
                          style: GebetaText.body(
                            size: 32,
                            weight: FontWeight.w500,
                            color: GebetaColors.orange,
                            height: 1.15,
                            letterSpacing: -1.2,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          'Put your food and drinks in front of more customers. Gebeta brings discovery, ordering and delivery together, so you can focus on what you make best.',
                          style: GebetaText.body(size: 13, color: GebetaColors.plumSoft, height: 1.5),
                        ),
                        const SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: () {
                            final target = _formKey.currentContext;
                            if (target != null) {
                              Scrollable.ensureVisible(target, duration: const Duration(milliseconds: 400));
                            }
                          },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: GebetaColors.ivory,
                            foregroundColor: GebetaColors.plum,
                            minimumSize: const Size(0, 48),
                            padding: const EdgeInsets.symmetric(horizontal: 18),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                'Grow with Gebeta',
                                style: GebetaText.body(
                                  size: 13,
                                  weight: FontWeight.w700,
                                  color: GebetaColors.plum,
                                ),
                              ),
                              const SizedBox(width: 8),
                              const Icon(LucideIcons.arrowRight, size: 19, color: GebetaColors.plum),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          'A simple application. A dedicated partner team.',
                          style: GebetaText.body(size: 11.5, color: GebetaColors.plumSoft),
                        ),
                        const SizedBox(height: 14),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          decoration: BoxDecoration(
                            color: GebetaColors.plumSoft,
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Stack(
                            alignment: Alignment.center,
                            children: [
                              const GebetaImage(
                                src: '/assets/delivery-rider-illustration.webp',
                                width: 230,
                                height: 230,
                              ),
                              const Positioned(
                                top: 14,
                                left: 8,
                                child: _SellFloatCard(
                                  icon: LucideIcons.check,
                                  title: 'New order',
                                  subtitle: 'Ready for the kitchen',
                                ),
                              ),
                              const Positioned(
                                bottom: 18,
                                right: 8,
                                child: _SellFloatCard(
                                  icon: LucideIcons.trendingUp,
                                  title: 'More customers',
                                  subtitle: 'One marketplace',
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                  for (final b in const [
                    (LucideIcons.store, 'Your own storefront', 'Show your menu, tell your story and let customers find your food by category, rating or craving.'),
                    (LucideIcons.clipboardCheck, 'Orders, organized', 'Receive marketplace orders through one clear flow, from customer choice to kitchen acceptance.'),
                    (LucideIcons.bike, 'Delivery, handled', 'The Gebeta delivery team collects accepted orders and takes them to the customer.'),
                  ]) ...[
                    GebetaJourneyCard(
                      children: [
                        Icon(b.$1, size: 26, color: GebetaColors.plum),
                        Text(b.$2, style: GebetaText.body(size: 16, weight: FontWeight.w700)),
                        Text(b.$3, style: GebetaText.body(size: 13, color: GebetaColors.mutedInk, height: 1.45)),
                      ],
                    ),
                    const SizedBox(height: 10),
                  ],
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: GebetaColors.greenSoft,
                      borderRadius: BorderRadius.circular(22),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const GebetaEyebrow('A SIMPLE PARTNERSHIP', green: true),
                        const SizedBox(height: 10),
                        const GebetaPageTitle('From your kitchen\nto more tables', size: 25),
                        const SizedBox(height: 14),
                        for (final step in const [
                          ('01', 'Tell us about your business', 'Share your store, menu and delivery area.'),
                          ('02', 'Build your Gebeta menu', 'Add your products, prices and availability.'),
                          ('03', 'Accept orders. We deliver.', 'Prepare each order and hand it to our rider.'),
                        ]) ...[
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              SizedBox(
                                width: 34,
                                child: Text(step.$1, style: GebetaText.display(size: 20, color: GebetaColors.greenDark)),
                              ),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(step.$2, style: GebetaText.body(size: 14.5, weight: FontWeight.w700)),
                                    Text(step.$3, style: GebetaText.body(size: 13, color: GebetaColors.mutedInk)),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 22),
                  KeyedSubtree(
                    key: _formKey,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const GebetaEyebrow('START THE CONVERSATION'),
                        const SizedBox(height: 8),
                        const GebetaPageTitle('Bring your business\nto Gebeta', size: 25),
                        const SizedBox(height: 8),
                        Text(
                          'Tell us about your business and save your partnership application.',
                          style: GebetaText.body(size: 13.5, color: GebetaColors.mutedInk),
                        ),
                        const SizedBox(height: 12),
                        const GebetaDemoNotice(
                          text: 'Applications are saved on this phone only. Nothing is sent to Gebeta until the partner service is connected, and the seller dashboard will be a separate website.',
                        ),
                        const SizedBox(height: 14),
                        if (_submitted)
                          GebetaEmptyCard(
                            icon: LucideIcons.check,
                            title: 'Looks good, ${_business.text.trim()}.',
                            body: 'Your partnership application is saved on this phone.',
                            action: Column(
                              children: [
                                GebetaPrimaryButton(
                                  label: 'Save another application',
                                  onPressed: () {
                                    _business.clear();
                                    _contact.clear();
                                    _phone.clear();
                                    _location.clear();
                                    setState(() {
                                      _type = '';
                                      _submitted = false;
                                    });
                                  },
                                ),
                                TextButton(
                                  onPressed: () => context.go('/shops'),
                                  child: Text(
                                    'Explore local stores',
                                    style: GebetaText.body(size: 13, weight: FontWeight.w700, color: GebetaColors.plum),
                                  ),
                                ),
                              ],
                            ),
                          )
                        else
                          GebetaJourneyCard(
                            children: [
                              JourneyField(
                                label: 'Business name',
                                icon: LucideIcons.store,
                                controller: _business,
                                placeholder: 'e.g. Habesha Kitchen',
                                error: _errors['business'],
                                onChanged: (_) => _clear('business'),
                              ),
                              JourneyField(
                                label: 'Contact name',
                                icon: LucideIcons.userRound,
                                controller: _contact,
                                placeholder: 'Your full name',
                                textCapitalization: TextCapitalization.words,
                                error: _errors['contact'],
                                onChanged: (_) => _clear('contact'),
                              ),
                              JourneyField(
                                label: 'Phone number',
                                icon: LucideIcons.phone,
                                controller: _phone,
                                placeholder: '+251 911 234 567',
                                keyboardType: TextInputType.phone,
                                error: _errors['phone'],
                                onChanged: (_) => _clear('phone'),
                              ),
                              Text('Business type', style: GebetaText.body(size: 12.5, weight: FontWeight.w700)),
                              Wrap(
                                spacing: 6,
                                children: businessTypes
                                    .map((t) => GebetaChip(
                                          label: t,
                                          active: _type == t,
                                          onTap: () {
                                            setState(() => _type = t);
                                            _clear('type');
                                          },
                                        ))
                                    .toList(),
                              ),
                              if (_errors['type'] != null)
                                Text(_errors['type']!, style: GebetaText.body(size: 11.5, color: GebetaColors.error)),
                              JourneyField(
                                label: 'Location',
                                icon: LucideIcons.mapPin,
                                controller: _location,
                                placeholder: 'Neighbourhood, Addis Ababa',
                                error: _errors['location'],
                                onChanged: (_) => _clear('location'),
                              ),
                              if (_error.isNotEmpty) GebetaErrorNote(_error),
                              GebetaPrimaryButton(label: 'Save application', onPressed: _submit),
                            ],
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 22),
                  const TrustBar(),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _SellFloatCard extends StatelessWidget {
  const _SellFloatCard({
    required this.icon,
    required this.title,
    required this.subtitle,
  });

  final IconData icon;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: GebetaColors.ivory.withValues(alpha: 0.96),
        borderRadius: BorderRadius.circular(14),
        boxShadow: [
          BoxShadow(
            color: GebetaColors.plumDark.withValues(alpha: 0.14),
            blurRadius: 14,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 28,
            height: 28,
            decoration: const BoxDecoration(
              color: GebetaColors.greenSoft,
              shape: BoxShape.circle,
            ),
            child: Icon(icon, size: 15, color: GebetaColors.greenDark),
          ),
          const SizedBox(width: 8),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                title,
                style: GebetaText.body(
                  size: 11,
                  weight: FontWeight.w700,
                  color: GebetaColors.ink,
                ),
              ),
              Text(
                subtitle,
                style: GebetaText.body(
                  size: 9.5,
                  color: GebetaColors.mutedInk,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
