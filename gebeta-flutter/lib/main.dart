import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import 'app/router.dart';
import 'core/services/gebeta_repository.dart';
import 'core/state/gebeta_state.dart';
import 'core/storage/app_storage.dart';
import 'core/theme/gebeta_theme.dart';
import 'core/theme/gebeta_tokens.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.dark,
    ),
  );
  await AppStorage.instance.init();
  final repo = GebetaRepository.instance;
  // Seed once at launch so all screens read real data immediately.
  repo.getAppData();

  final prefsState = GebetaPreferencesState(repo);
  final accountState = GebetaAccountState(repo);
  final catalogState = GebetaCatalogState(repo);
  unawaited(catalogState.syncFromApi());
  final shoppingState = GebetaShoppingState(repo, accountState);
  final ordersState = GebetaOrdersState(repo, accountState);
  unawaited(ordersState.syncFromApi());

  runApp(
    MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: prefsState),
        ChangeNotifierProvider.value(value: accountState),
        ChangeNotifierProvider.value(value: catalogState),
        ChangeNotifierProvider.value(value: shoppingState),
        ChangeNotifierProvider.value(value: ordersState),
      ],
      child: GebetaApp(prefsState: prefsState),
    ),
  );
}

class GebetaApp extends StatefulWidget {
  const GebetaApp({super.key, required this.prefsState});
  final GebetaPreferencesState prefsState;

  @override
  State<GebetaApp> createState() => _GebetaAppState();
}

class _GebetaAppState extends State<GebetaApp> {
  late final _router = buildGebetaRouter(widget.prefsState);

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'Gebeta',
      debugShowCheckedModeBanner: false,
      theme: buildGebetaTheme(),
      color: GebetaColors.ivory,
      routerConfig: _router,
    );
  }
}
