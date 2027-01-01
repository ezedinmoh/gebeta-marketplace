import 'package:material_ui/material_ui.dart';

/// Smooth pulsing placeholder block matching Gebeta's warm surface palette.
class GebetaSkeletonBox extends StatefulWidget {
  const GebetaSkeletonBox({
    super.key,
    this.width,
    this.height = 16,
    this.borderRadius = 10,
  });

  final double? width;
  final double height;
  final double borderRadius;

  @override
  State<GebetaSkeletonBox> createState() => _GebetaSkeletonBoxState();
}

class _GebetaSkeletonBoxState extends State<GebetaSkeletonBox>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 950),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (_, _) {
        final color = Color.lerp(
          const Color(0xFFEBE4F0),
          const Color(0xFFF7F4FA),
          Curves.easeInOut.transform(_controller.value),
        );
        return Container(
          width: widget.width,
          height: widget.height,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(widget.borderRadius),
          ),
        );
      },
    );
  }
}

/// 2-column skeleton grid matching Gebeta's product cards while fetching catalog data.
class GebetaProductGridSkeleton extends StatelessWidget {
  const GebetaProductGridSkeleton({super.key, this.itemCount = 4});

  final int itemCount;

  @override
  Widget build(BuildContext context) {
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        mainAxisSpacing: 12,
        crossAxisSpacing: 12,
        childAspectRatio: 0.66,
      ),
      itemCount: itemCount,
      itemBuilder: (_, _) => Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: const Color(0xFFECE6F0)),
        ),
        clipBehavior: Clip.antiAlias,
        child: const Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            GebetaSkeletonBox(width: double.infinity, height: 144, borderRadius: 0),
            Padding(
              padding: EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  GebetaSkeletonBox(width: 110, height: 14),
                  SizedBox(height: 6),
                  GebetaSkeletonBox(width: 72, height: 11),
                  SizedBox(height: 10),
                  GebetaSkeletonBox(width: 64, height: 16),
                  SizedBox(height: 12),
                  GebetaSkeletonBox(width: double.infinity, height: 34, borderRadius: 12),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
