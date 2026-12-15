import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/mockito.dart';
import 'package:provider/provider.dart';
import 'package:go_router/go_router.dart';
import 'package:train_with_joe/screens/signin_screen.dart';
import 'package:train_with_joe/providers/auth_provider.dart' as app;
import 'package:train_with_joe/providers/user_provider.dart';
import 'package:train_with_joe/widgets/app_shell.dart';
import 'package:train_with_joe/l10n/generated/app_localizations.dart';
import 'signin_screen_test.mocks.dart';

// Mock UserProvider that doesn't call API
class MockUserProvider extends UserProvider {
  @override
  Future<void> loadUser() async {}
}

/// Regression tests for the gray box on the sign-in screen: material_ui
/// widgets (TextField, NavigationBar) need material_ui's own
/// MaterialLocalizations. With the SDK flutter_localizations delegates they
/// got none for non-English locales and threw a null check.
void main() {
  late app.AuthProvider authProvider;

  setUp(() {
    final mockAuthService = MockAuthService();
    when(mockAuthService.isUserSignedIn()).thenAnswer((_) async => false);
    when(mockAuthService.fetchUserEmail()).thenAnswer((_) async => null);
    authProvider = app.AuthProvider(authService: mockAuthService);
  });

  Widget createApp(Locale locale, GoRouter router) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider<app.AuthProvider>.value(value: authProvider),
        ChangeNotifierProvider<UserProvider>(create: (_) => MockUserProvider()),
      ],
      child: MaterialApp.router(
        routerConfig: router,
        locale: locale,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
      ),
    );
  }

  final nonEnglishLocales = AppLocalizations.supportedLocales
      .where((l) => l.languageCode != 'en')
      .toList();

  test('app supports non-English locales', () {
    expect(nonEnglishLocales, isNotEmpty);
  });

  for (final locale in nonEnglishLocales) {
    testWidgets('SignInScreen renders the form for locale ${locale.languageCode}', (tester) async {
      final router = GoRouter(
        initialLocation: '/signin',
        routes: [
          GoRoute(path: '/signin', builder: (context, state) => const SignInScreen()),
        ],
      );

      await tester.pumpWidget(createApp(locale, router));
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(find.byType(ErrorWidget), findsNothing);
      expect(find.byType(TextFormField), findsNWidgets(2)); // Email and password
      expect(find.byType(ElevatedButton), findsOneWidget);
    });

    testWidgets('AppShell renders the NavigationBar for locale ${locale.languageCode}', (tester) async {
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);

      final router = GoRouter(
        initialLocation: '/home',
        routes: [
          ShellRoute(
            builder: (context, state, child) => AppShell(child: child),
            routes: [
              GoRoute(path: '/home', builder: (context, state) => const SizedBox()),
            ],
          ),
        ],
      );

      await tester.pumpWidget(createApp(locale, router));
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(find.byType(ErrorWidget), findsNothing);
      expect(find.byType(NavigationBar), findsOneWidget);
    });
  }
}
