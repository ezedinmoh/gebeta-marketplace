import 'package:material_ui/material_ui.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../models/models.dart';
import '../theme/gebeta_theme.dart';
import '../theme/gebeta_tokens.dart';
import '../utils/commerce.dart';

({Color fg, Color bg, IconData icon}) orderToneStyle(String tone) {
  switch (tone) {
    case 'preparing':
      return (fg: GebetaColors.tonePreparing, bg: GebetaColors.tonePreparingSoft, icon: LucideIcons.chefHat);
    case 'assigned':
      return (fg: GebetaColors.toneAssigned, bg: GebetaColors.orangeSoft, icon: LucideIcons.userCheck);
    case 'onway':
      return (fg: GebetaColors.toneOnway, bg: GebetaColors.toneOnwaySoft, icon: LucideIcons.bike);
    case 'delivered':
      return (fg: GebetaColors.greenDark, bg: GebetaColors.greenSoft, icon: LucideIcons.check);
    case 'cancelled':
      return (fg: GebetaColors.error, bg: GebetaColors.roseSoft, icon: LucideIcons.xCircle);
    case 'placed':
    default:
      return (fg: GebetaColors.plum, bg: GebetaColors.plumSoft, icon: LucideIcons.receiptText);
  }
}

class OrderStatusBadge extends StatelessWidget {
  const OrderStatusBadge({super.key, required this.status, this.riderId});

  final String status;
  final String? riderId;

  @override
  Widget build(BuildContext context) {
    final badge = statusBadge(status: status, riderId: riderId);
    final style = orderToneStyle(badge.tone);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: style.bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(style.icon, size: 12, color: style.fg),
          const SizedBox(width: 5),
          Text(
            badge.label,
            style: GebetaText.body(size: 11, weight: FontWeight.w700, color: style.fg),
          ),
        ],
      ),
    );
  }
}

class OrderTimeline extends StatelessWidget {
  const OrderTimeline({
    super.key,
    required this.status,
    this.riderId,
    required this.createdAt,
    required this.statusTimes,
    required this.deliveryMinutes,
    required this.now,
  });

  final String status;
  final String? riderId;
  final String createdAt;
  final Map<String, String> statusTimes;
  final int deliveryMinutes;
  final DateTime now;

  @override
  Widget build(BuildContext context) {
    final stage = trackingStage(status: status, riderId: riderId);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4),
      child: Column(
        children: List.generate(trackingSteps.length, (index) {
          final step = index == 1 && (status == 'ready' || stage >= 2)
              ? (stage == 1 ? 'Prepared · Ready for pickup' : 'Prepared')
              : trackingSteps[index];
          final done = stage == 4 || index < stage;
          final current = index == stage && stage != 4;
          final time = formatStepTime(
            index == 1 && status == 'ready'
                ? (statusTimes['ready'] ?? stepTime(createdAt, statusTimes, index))
                : stepTime(createdAt, statusTimes, index),
            now,
          );
          final note = current
              ? (index == 3
                  ? 'Arriving in ~ ${minutesRemaining(deliveryMinutes, statusTimes, now)} min'
                  : (time.isNotEmpty
                      ? time
                      : (index == 1 && status == 'ready' ? 'Waiting for rider' : 'In progress')))
              : done
                  ? (time.isNotEmpty ? time : 'Complete')
                  : '';
          final last = index == trackingSteps.length - 1;
          return IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SizedBox(
                  width: 22,
                  child: Column(
                    children: [
                      Container(
                        width: 22,
                        height: 22,
                        decoration: BoxDecoration(
                          color: done ? GebetaColors.greenDark : GebetaColors.white,
                          shape: BoxShape.circle,
                          border: Border.all(
                            width: current ? 5 : 2,
                            color: done
                                ? GebetaColors.greenDark
                                : current
                                    ? GebetaColors.orange
                                    : GebetaColors.stepIdle,
                          ),
                        ),
                        child: done
                            ? const Icon(LucideIcons.check, size: 12, color: GebetaColors.white)
                            : null,
                      ),
                      if (!last)
                        Expanded(
                          child: Container(
                            width: 2,
                            color: done ? GebetaColors.green : GebetaColors.line,
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Padding(
                    padding: EdgeInsets.only(bottom: last ? 0 : 14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          step,
                          style: GebetaText.body(
                            size: 14,
                            weight: current ? FontWeight.w800 : FontWeight.w600,
                            color: current || done ? GebetaColors.ink : GebetaColors.mutedInk,
                          ),
                        ),
                        if (note.isNotEmpty) ...[
                          const SizedBox(height: 1),
                          Text(
                            note,
                            style: GebetaText.body(
                              size: 12,
                              weight: current ? FontWeight.w700 : FontWeight.w400,
                              color: current ? GebetaColors.toneCurrent : GebetaColors.mutedInk,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ],
            ),
          );
        }),
      ),
    );
  }
}

class ProfileOrderCard extends StatelessWidget {
  const ProfileOrderCard({
    super.key,
    required this.order,
    required this.image,
    required this.onTap,
  });

  final Order order;
  final String? image;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: GebetaColors.paper,
      borderRadius: BorderRadius.circular(18),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: GebetaColors.line),
          ),
          child: Row(
            children: [
              Container(
                width: 68,
                height: 68,
                decoration: BoxDecoration(
                  color: GebetaColors.search,
                  borderRadius: BorderRadius.circular(14),
                ),
                alignment: Alignment.center,
                child: image != null
                    ? Image.asset(
                        'assets/gebeta/${image!.replaceFirst('/assets/', '')}',
                        width: 58,
                        height: 58,
                        fit: BoxFit.contain,
                        errorBuilder: (_, _, _) => const Icon(LucideIcons.package, color: GebetaColors.plum),
                      )
                    : const Icon(LucideIcons.package, color: GebetaColors.plum),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      displayOrderNumber(order),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: GebetaText.body(size: 14, weight: FontWeight.w700),
                    ),
                    const SizedBox(height: 4),
                    OrderStatusBadge(status: order.status, riderId: order.riderId),
                    const SizedBox(height: 4),
                    Text(
                      formatOrderDate(order.createdAt),
                      style: GebetaText.body(size: 11.5, color: GebetaColors.mutedInk),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    '${order.total} ETB',
                    style: GebetaText.body(size: 13.5, weight: FontWeight.w700, color: GebetaColors.plum),
                  ),
                  const SizedBox(height: 4),
                  const Icon(LucideIcons.chevronRight, size: 17, color: GebetaColors.mutedInk),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
