public with sharing class SecurityEnforced {
    public void read() {
        List<Account> rows = [SELECT Id FROM Account WITH SECURITY_ENFORCED];
    }
}
