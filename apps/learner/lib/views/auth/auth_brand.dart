import 'package:flutter/material.dart';

class AuthBrand extends StatelessWidget {
  const AuthBrand({this.compact = false, super.key});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Image.asset(
        'assets/brand/logo-horizontal.png',
        width: compact ? 190 : 230,
        height: compact ? 82 : 100,
        fit: BoxFit.contain,
        semanticLabel: 'Interview AI Coach',
        errorBuilder: (_, __, ___) => Text(
          'Interview AI Coach',
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.w900,
                color: Theme.of(context).colorScheme.primary,
              ),
        ),
      ),
    );
  }
}
