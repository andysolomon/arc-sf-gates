public with sharing class OrderService {
    public List<Order> read(Id accountId) {
        return [
            SELECT Id
            FROM Order
            WHERE AccountId = :accountId
            LIMIT 50
        ];
    }
}
