public with sharing class Injected {
    public void read(String name) {
        Database.query('SELECT Id FROM Account' + name);
    }
}
