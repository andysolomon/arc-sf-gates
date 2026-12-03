@IsTest(SeeAllData=true)
public class SeeAllData {
    @IsTest
    static void readsOrg() {
        Account row = [SELECT Id FROM Account LIMIT 1];
    }
}
